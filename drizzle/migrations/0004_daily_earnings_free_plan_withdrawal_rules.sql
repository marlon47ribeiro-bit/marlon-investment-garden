CREATE TABLE public.investment_earnings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), investment_id uuid NOT NULL REFERENCES public.investments(id), user_id uuid NOT NULL, amount numeric NOT NULL CHECK (amount > 0 AND amount <= 1000000 AND amount = round(amount,2)), earning_date date NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), created_by uuid NOT NULL,
 UNIQUE(investment_id, earning_date)
);
GRANT SELECT ON public.investment_earnings TO authenticated;
GRANT ALL ON public.investment_earnings TO service_role;
ALTER TABLE public.investment_earnings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or admin earnings read" ON public.investment_earnings FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE UNIQUE INDEX investments_one_free_plan ON public.investments(user_id) WHERE plan_id = 'gratis-3';
ALTER POLICY "Insert own pending" ON public.investments WITH CHECK (auth.uid() = user_id AND status = 'pendente' AND confirmed_at IS NULL AND ((plan_id='ciclo-7' AND amount=30) OR (plan_id='ciclo-15' AND amount=50) OR (plan_id='ciclo-30' AND amount=150) OR (plan_id='pos-fixado' AND amount BETWEEN 20 AND 550) OR (plan_id='prazo-fixo' AND amount BETWEEN 50 AND 550) OR (plan_id='imobiliario' AND amount BETWEEN 100 AND 500) OR (plan_id='multimercado' AND amount BETWEEN 30 AND 450) OR (plan_id='renda-imobiliaria' AND amount BETWEEN 20 AND 400) OR (plan_id='acoes' AND amount BETWEEN 25 AND 550)));
CREATE FUNCTION public.has_paid_plan(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.investments WHERE user_id=_uid AND status='ativo' AND confirmed_at IS NOT NULL AND amount>0 AND plan_id <> 'gratis-3') $$;
REVOKE EXECUTE ON FUNCTION public.has_paid_plan(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_paid_plan(uuid) TO authenticated, service_role;
CREATE FUNCTION public.activate_free_plan() RETURNS public.investments LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _row public.investments;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF EXISTS(SELECT 1 FROM public.investments WHERE user_id=_uid AND plan_id='gratis-3') THEN RAISE EXCEPTION 'O plano grátis só pode ser ativado uma vez por cliente.'; END IF;
 INSERT INTO public.investments(user_id,user_email,plan_id,amount,status,confirmed_at) VALUES(_uid,auth.jwt()->>'email','gratis-3',0,'ativo',now()) RETURNING * INTO _row;
 RETURN _row;
END $$;
REVOKE EXECUTE ON FUNCTION public.activate_free_plan() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_free_plan() TO authenticated, service_role;
CREATE FUNCTION public.credit_daily_earning(_investment_id uuid,_amount numeric,_date date) RETURNS public.investment_earnings LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _inv public.investments; _row public.investment_earnings; _today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 SELECT * INTO _inv FROM public.investments WHERE id=_investment_id FOR UPDATE;
 IF NOT FOUND OR _inv.status <> 'ativo' OR _inv.confirmed_at IS NULL THEN RAISE EXCEPTION 'Selecione um plano ativo e confirmado.'; END IF;
 IF _amount IS NULL OR _amount <= 0 OR _amount > 1000000 OR round(_amount,2) <> _amount THEN RAISE EXCEPTION 'Informe um rendimento positivo com até duas casas decimais.'; END IF;
 IF _date IS NULL OR _date > _today OR _date < (_inv.confirmed_at AT TIME ZONE 'America/Sao_Paulo')::date THEN RAISE EXCEPTION 'A data deve estar entre a ativação e hoje.'; END IF;
 IF _inv.plan_id='gratis-3' AND (_date >= ((_inv.confirmed_at AT TIME ZONE 'America/Sao_Paulo')::date + 3)) THEN RAISE EXCEPTION 'O plano grátis rende apenas nos seus 3 dias de vigência.'; END IF;
 IF EXISTS(SELECT 1 FROM public.withdrawals WHERE investment_id=_inv.id AND status IN ('pendente','pago')) THEN RAISE EXCEPTION 'Este plano já tem resgate solicitado.'; END IF;
 IF EXISTS(SELECT 1 FROM public.investment_earnings WHERE investment_id=_inv.id AND earning_date=_date) THEN RAISE EXCEPTION 'Já existe rendimento lançado para este plano nesta data.'; END IF;
 INSERT INTO public.investment_earnings(investment_id,user_id,amount,earning_date,created_by) VALUES(_inv.id,_inv.user_id,_amount,_date,auth.uid()) RETURNING * INTO _row;
 RETURN _row;
END $$;
REVOKE EXECUTE ON FUNCTION public.credit_daily_earning(uuid,numeric,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.credit_daily_earning(uuid,numeric,date) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.request_withdrawal(_amount numeric,_pix_key text) RETURNS public.withdrawals LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _agora timestamp:=now() AT TIME ZONE 'America/Sao_Paulo'; _balance numeric; _reserved numeric; _fee numeric; _row public.withdrawals;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para solicitar um saque.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF NOT public.has_paid_plan(_uid) THEN RAISE EXCEPTION 'Para sacar, você precisa ter um plano pago e confirmado. O plano grátis não libera saques.'; END IF;
 IF extract(isodow FROM _agora) NOT BETWEEN 1 AND 5 OR _agora::time < time '10:00' OR _agora::time >= time '17:00' THEN RAISE EXCEPTION 'Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de São Paulo).'; END IF;
 IF _amount IS NULL OR _amount < 10 OR _amount > 1000000 OR round(_amount,2) <> _amount THEN RAISE EXCEPTION 'Informe um saque de pelo menos R$ 10,00, com até duas casas decimais.'; END IF;
 IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Informe uma chave Pix válida.'; END IF;
 SELECT coalesce(sum(amount),0) INTO _balance FROM public.checkins WHERE user_id=_uid AND NOT paid;
 SELECT _balance+coalesce(sum(e.amount),0) INTO _balance FROM public.investment_earnings e JOIN public.investments i ON i.id=e.investment_id WHERE e.user_id=_uid AND now() >= i.confirmed_at + make_interval(days=>public.investment_cycle_days(i.plan_id));
 SELECT coalesce(sum(amount),0) INTO _reserved FROM public.withdrawals WHERE user_id=_uid AND investment_id IS NULL AND status IN ('pendente','pago');
 IF _balance-_reserved < _amount THEN RAISE EXCEPTION 'Saldo disponível insuficiente para este saque.'; END IF;
 _fee:=round(_amount*0.10,2);
 INSERT INTO public.withdrawals(user_id,user_email,amount,fee,net_amount,pix_key) VALUES(_uid,auth.jwt()->>'email',_amount,_fee,_amount-_fee,trim(_pix_key)) RETURNING * INTO _row;
 RETURN _row;
END $$;
REVOKE EXECUTE ON FUNCTION public.request_withdrawal(numeric,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(numeric,text) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.request_investment_redemption(_investment_id uuid,_pix_key text) RETURNS public.withdrawals LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _inv public.investments; _release timestamptz; _fee numeric; _row public.withdrawals;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para resgatar.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF NOT public.has_paid_plan(_uid) THEN RAISE EXCEPTION 'Para sacar, você precisa ter um plano pago e confirmado.'; END IF;
 IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Informe uma chave Pix válida.'; END IF;
 SELECT * INTO _inv FROM public.investments WHERE id=_investment_id AND user_id=_uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Investimento não encontrado.'; END IF;
 IF _inv.status <> 'ativo' OR _inv.confirmed_at IS NULL OR _inv.amount <= 0 OR _inv.plan_id='gratis-3' THEN RAISE EXCEPTION 'Somente o valor aplicado de planos pagos e ativos pode ser resgatado.'; END IF;
 _release:=_inv.confirmed_at+make_interval(days=>public.investment_cycle_days(_inv.plan_id));
 IF now() < _release THEN RAISE EXCEPTION 'Resgate liberado somente em %',to_char(_release AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY HH24:MI'); END IF;
 IF EXISTS(SELECT 1 FROM public.withdrawals WHERE investment_id=_inv.id AND status IN ('pendente','pago')) THEN RAISE EXCEPTION 'Este investimento já tem um resgate solicitado.'; END IF;
 _fee:=CASE WHEN public.investment_cycle_days(_inv.plan_id)=0 THEN round(_inv.amount*0.10,2) ELSE 0 END;
 INSERT INTO public.withdrawals(user_id,user_email,amount,fee,net_amount,pix_key,investment_id) VALUES(_uid,auth.jwt()->>'email',_inv.amount,_fee,_inv.amount-_fee,trim(_pix_key),_inv.id) RETURNING * INTO _row;
 RETURN _row;
END $$;