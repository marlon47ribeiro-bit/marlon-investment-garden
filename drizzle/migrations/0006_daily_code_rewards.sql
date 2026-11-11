CREATE TABLE IF NOT EXISTS public.daily_codes (code_date date PRIMARY KEY, code text NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.daily_codes TO service_role;
ALTER TABLE public.daily_codes ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.code_rewards (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 code_date date NOT NULL,
 amount numeric NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE (user_id, code_date)
);
GRANT SELECT ON public.code_rewards TO authenticated;
GRANT ALL ON public.code_rewards TO service_role;
ALTER TABLE public.code_rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin code rewards read" ON public.code_rewards FOR SELECT TO authenticated
 USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.ensure_daily_code() RETURNS public.daily_codes
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _d date := (now() AT TIME ZONE 'America/Sao_Paulo')::date; _row public.daily_codes;
BEGIN
 INSERT INTO public.daily_codes(code_date, code)
 VALUES (_d, upper(substr(md5(gen_random_uuid()::text),1,8)))
 ON CONFLICT (code_date) DO NOTHING;
 SELECT * INTO _row FROM public.daily_codes WHERE code_date = _d;
 RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.ensure_daily_code() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_daily_code() RETURNS public.daily_codes
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso restrito.'; END IF;
 RETURN public.ensure_daily_code();
END $$;
REVOKE ALL ON FUNCTION public.admin_daily_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_daily_code() TO authenticated;

CREATE OR REPLACE FUNCTION public.redeem_daily_code(_code text) RETURNS public.code_rewards
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _today public.daily_codes; _row public.code_rewards;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para usar o código.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 _today := public.ensure_daily_code();
 IF EXISTS (SELECT 1 FROM public.code_rewards WHERE user_id=_uid AND code_date=_today.code_date) THEN
  RAISE EXCEPTION 'Você já usou o código de hoje. Volte amanhã.'; END IF;
 IF _code IS NULL OR upper(trim(_code)) <> _today.code THEN RAISE EXCEPTION 'Código inválido ou expirado.'; END IF;
 INSERT INTO public.code_rewards(user_id, code_date, amount)
 VALUES (_uid, _today.code_date, (floor(random()*101)+50)/100.0) RETURNING * INTO _row;
 RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.redeem_daily_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_daily_code(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.request_withdrawal(_amount numeric, _pix_key text)
 RETURNS withdrawals LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _uid uuid:=auth.uid(); _agora timestamp:=now() AT TIME ZONE 'America/Sao_Paulo'; _balance numeric; _reserved numeric; _fee numeric; _row public.withdrawals;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para solicitar um saque.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF NOT public.has_paid_plan(_uid) THEN RAISE EXCEPTION 'Para sacar, você precisa ter um plano pago e confirmado. O plano grátis não libera saques.'; END IF;
 IF extract(isodow FROM _agora) NOT BETWEEN 1 AND 5 OR _agora::time < time '10:00' OR _agora::time >= time '17:00' THEN RAISE EXCEPTION 'Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de São Paulo).'; END IF;
 IF _amount IS NULL OR _amount < 10 OR _amount > 1000000 OR round(_amount,2) <> _amount THEN RAISE EXCEPTION 'Informe um saque de pelo menos R$ 10,00, com até duas casas decimais.'; END IF;
 IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Informe uma chave Pix válida.'; END IF;
 SELECT coalesce(sum(amount),0) INTO _balance FROM public.checkins WHERE user_id=_uid AND NOT paid;
 SELECT _balance+coalesce(sum(amount),0) INTO _balance FROM public.code_rewards WHERE user_id=_uid;
 SELECT _balance+coalesce(sum(e.amount),0) INTO _balance FROM public.investment_earnings e JOIN public.investments i ON i.id=e.investment_id WHERE e.user_id=_uid AND now() >= i.confirmed_at + make_interval(days=>public.investment_cycle_days(i.plan_id));
 SELECT coalesce(sum(amount),0) INTO _reserved FROM public.withdrawals WHERE user_id=_uid AND investment_id IS NULL AND status IN ('pendente','pago');
 IF _balance-_reserved < _amount THEN RAISE EXCEPTION 'Saldo disponível insuficiente para este saque.'; END IF;
 _fee:=round(_amount*0.10,2);
 INSERT INTO public.withdrawals(user_id,user_email,amount,fee,net_amount,pix_key) VALUES(_uid,auth.jwt()->>'email',_amount,_fee,_amount-_fee,trim(_pix_key)) RETURNING * INTO _row;
 RETURN _row;
END $function$;