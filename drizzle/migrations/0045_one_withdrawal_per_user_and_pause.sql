CREATE TABLE public.platform_settings (key text PRIMARY KEY, value text NOT NULL, updated_at timestamptz NOT NULL DEFAULT clock_timestamp());
GRANT ALL ON public.platform_settings TO service_role;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.withdrawals_paused()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT value FROM public.platform_settings WHERE key = 'withdrawals_paused'), 'false') = 'true';
$$;
REVOKE ALL ON FUNCTION public.withdrawals_paused() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.withdrawals_paused() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_withdrawals_paused(_paused boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso negado';
  END IF;
  INSERT INTO public.platform_settings (key, value, updated_at)
  VALUES ('withdrawals_paused', CASE WHEN _paused THEN 'true' ELSE 'false' END, clock_timestamp())
  ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at;
  RETURN _paused;
END $$;
REVOKE ALL ON FUNCTION public.set_withdrawals_paused(boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_withdrawals_paused(boolean) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_withdrawal_window()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.withdrawals_paused() THEN
    RAISE EXCEPTION 'Os saques estão temporariamente suspensos e serão liberados no lançamento da plataforma.';
  END IF;
  IF NOT public.withdrawal_window_open(clock_timestamp()) THEN
    RAISE EXCEPTION 'Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de Brasília).';
  END IF;
  IF EXISTS (SELECT 1 FROM public.withdrawals WHERE user_id = NEW.user_id AND status = 'pendente') THEN
    RAISE EXCEPTION 'Você já tem um saque em andamento. Aguarde a conclusão para solicitar outro.';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_withdrawal_window() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.request_withdrawal(_amount numeric, _pix_key text)
RETURNS public.withdrawals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _uid uuid:=auth.uid(); _agora timestamp:=now() AT TIME ZONE 'America/Sao_Paulo'; _balance numeric; _fee numeric; _row public.withdrawals;
BEGIN PERFORM public.assert_account_access(); PERFORM public.assert_special_withdrawal_eligible();
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para solicitar um saque.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF public.withdrawals_paused() THEN RAISE EXCEPTION 'Os saques estão temporariamente suspensos e serão liberados no lançamento da plataforma.'; END IF;
 IF NOT public.has_paid_plan(_uid) THEN RAISE EXCEPTION 'Para sacar, você precisa ter um plano pago e confirmado. O plano grátis não libera saques.'; END IF;
 IF NOT public.withdrawal_window_open(clock_timestamp()) THEN RAISE EXCEPTION 'Saques: em 15/11/2026, das 08:30 até antes das 11:30; nos demais dias, segunda a sexta das 10:00 até antes das 17:00 (Brasília).'; END IF;
 IF EXISTS (SELECT 1 FROM public.withdrawals WHERE user_id = _uid AND status = 'pendente') THEN RAISE EXCEPTION 'Você já tem um saque em andamento. Aguarde a conclusão para solicitar outro.'; END IF;
 IF _amount IS NULL OR _amount < 10 OR _amount > 1000000 OR round(_amount,2) <> _amount THEN RAISE EXCEPTION 'Informe um saque de pelo menos R$ 10,00, com até duas casas decimais.'; END IF;
 IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Informe uma chave Pix válida.'; END IF;
 _balance:=public.my_withdrawal_balance();
 IF _balance < _amount THEN RAISE EXCEPTION 'Saldo disponível insuficiente para este saque.'; END IF;
 _fee:=round(_amount*0.14,2);
 INSERT INTO public.withdrawals(user_id,user_email,amount,fee,net_amount,pix_key) VALUES(_uid,auth.jwt()->>'email',_amount,_fee,_amount-_fee,trim(_pix_key)) RETURNING * INTO _row;
 RETURN _row;
END $$;

CREATE OR REPLACE FUNCTION public.request_investment_redemption(_investment_id uuid, _pix_key text)
RETURNS public.withdrawals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE _uid uuid:=auth.uid(); _inv public.investments; _release timestamptz; _fee numeric; _row public.withdrawals;
BEGIN PERFORM public.assert_account_access(); PERFORM public.assert_special_withdrawal_eligible();
 IF NOT public.withdrawal_window_open(clock_timestamp()) THEN RAISE EXCEPTION 'Saques: em 15/11/2026, das 08:30 até antes das 11:30; nos demais dias, segunda a sexta das 10:00 até antes das 17:00 (Brasília).'; END IF;
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para resgatar.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF public.withdrawals_paused() THEN RAISE EXCEPTION 'Os saques estão temporariamente suspensos e serão liberados no lançamento da plataforma.'; END IF;
 IF NOT public.has_paid_plan(_uid) THEN RAISE EXCEPTION 'Para sacar, você precisa ter um plano pago e confirmado.'; END IF;
 IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Informe uma chave Pix válida.'; END IF;
 IF EXISTS (SELECT 1 FROM public.withdrawals WHERE user_id = _uid AND status = 'pendente') THEN RAISE EXCEPTION 'Você já tem um saque em andamento. Aguarde a conclusão para solicitar outro.'; END IF;
 SELECT * INTO _inv FROM public.investments WHERE id=_investment_id AND user_id=_uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Investimento não encontrado.'; END IF;
 IF _inv.status <> 'ativo' OR _inv.confirmed_at IS NULL OR _inv.amount <= 0 OR _inv.plan_id='gratis-3' THEN RAISE EXCEPTION 'Somente o valor aplicado de planos pagos e ativos pode ser resgatado.'; END IF;
 _release:=_inv.confirmed_at+make_interval(days=>public.investment_cycle_days(_inv.plan_id));
 IF now() < _release THEN RAISE EXCEPTION 'Resgate liberado somente em %',to_char(_release AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY HH24:MI'); END IF;
 IF EXISTS(SELECT 1 FROM public.withdrawals WHERE investment_id=_inv.id AND status IN ('pendente','pago')) THEN RAISE EXCEPTION 'Este investimento já tem um resgate solicitado.'; END IF;
 _fee:=round(_inv.amount*0.14,2);
 INSERT INTO public.withdrawals(user_id,user_email,amount,fee,net_amount,pix_key,investment_id) VALUES(_uid,auth.jwt()->>'email',_inv.amount,_fee,_inv.amount-_fee,trim(_pix_key),_inv.id) RETURNING * INTO _row;
 RETURN _row;
END $$;