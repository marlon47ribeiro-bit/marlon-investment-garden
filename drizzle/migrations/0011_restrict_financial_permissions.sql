-- Invoker permissions enforce investment RLS for direct callers, while trusted referral aggregation keeps its existing definer context.
CREATE OR REPLACE FUNCTION public.has_paid_plan(_uid uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.investments WHERE user_id=_uid AND status='ativo' AND confirmed_at IS NOT NULL AND amount>0 AND plan_id <> 'gratis-3');
$$;
REVOKE ALL ON FUNCTION public.has_paid_plan(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_paid_plan(uuid) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.credit_daily_earning(_investment_id uuid,_amount numeric,_date date)
RETURNS public.investment_earnings LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _inv public.investments; _row public.investment_earnings; _today date:=(now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 SELECT * INTO _inv FROM public.investments WHERE id=_investment_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Selecione um plano ativo e confirmado.'; END IF;
 IF _inv.user_id = auth.uid() THEN RAISE EXCEPTION 'Não é permitido lançar rendimentos para sua própria conta.'; END IF;
 IF _inv.status <> 'ativo' OR _inv.confirmed_at IS NULL THEN RAISE EXCEPTION 'Selecione um plano ativo e confirmado.'; END IF;
 IF _amount IS NULL OR _amount <= 0 OR _amount > 1000000 OR round(_amount,2) <> _amount THEN RAISE EXCEPTION 'Informe um rendimento positivo com até duas casas decimais.'; END IF;
 IF _date IS NULL OR _date > _today OR _date < (_inv.confirmed_at AT TIME ZONE 'America/Sao_Paulo')::date THEN RAISE EXCEPTION 'A data deve estar entre a ativação e hoje.'; END IF;
 IF _inv.plan_id='gratis-3' AND (_date >= ((_inv.confirmed_at AT TIME ZONE 'America/Sao_Paulo')::date + 3)) THEN RAISE EXCEPTION 'O plano grátis rende apenas nos seus 3 dias de vigência.'; END IF;
 IF EXISTS(SELECT 1 FROM public.withdrawals WHERE investment_id=_inv.id AND status IN ('pendente','pago')) THEN RAISE EXCEPTION 'Este plano já tem resgate solicitado.'; END IF;
 IF EXISTS(SELECT 1 FROM public.investment_earnings WHERE investment_id=_inv.id AND earning_date=_date) THEN RAISE EXCEPTION 'Já existe rendimento lançado para este plano nesta data.'; END IF;
 INSERT INTO public.investment_earnings(investment_id,user_id,amount,earning_date,created_by) VALUES(_inv.id,_inv.user_id,_amount,_date,auth.uid()) RETURNING * INTO _row;
 RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.credit_daily_earning(uuid,numeric,date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.credit_daily_earning(uuid,numeric,date) TO authenticated, service_role;