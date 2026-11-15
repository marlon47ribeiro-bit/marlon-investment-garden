CREATE TABLE public.earning_adjustments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 earning_id uuid NOT NULL REFERENCES public.investment_earnings(id),
 investment_id uuid NOT NULL REFERENCES public.investments(id),
 user_id uuid NOT NULL REFERENCES public.profiles(user_id),
 amount numeric NOT NULL CHECK(amount <> 0),
 previous_amount numeric NOT NULL CHECK(previous_amount >= 0),
 corrected_amount numeric NOT NULL CHECK(corrected_amount >= 0 AND corrected_amount <= 1000000),
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300),
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 request_id uuid NOT NULL UNIQUE,
 CHECK(amount = corrected_amount - previous_amount)
);
GRANT SELECT ON public.earning_adjustments TO authenticated;
GRANT ALL ON public.earning_adjustments TO service_role;
ALTER TABLE public.earning_adjustments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or admin reads adjustments" ON public.earning_adjustments FOR SELECT TO authenticated USING (public.account_access_allowed() AND (user_id=auth.uid() OR public.has_role(auth.uid(),'admin')));
CREATE INDEX earning_adjustments_earning_idx ON public.earning_adjustments(earning_id);
CREATE INDEX earning_adjustments_user_idx ON public.earning_adjustments(user_id);
CREATE FUNCTION public.reject_earning_adjustment_changes() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN RAISE EXCEPTION 'Correções preservadas: registre uma nova correção.'; END $$;
REVOKE ALL ON FUNCTION public.reject_earning_adjustment_changes() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER immutable_earning_adjustments BEFORE UPDATE OR DELETE ON public.earning_adjustments FOR EACH ROW EXECUTE FUNCTION public.reject_earning_adjustment_changes();
CREATE TRIGGER admin_balances_adjustments AFTER INSERT ON public.earning_adjustments FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_balance_change();
CREATE FUNCTION public.earnings_account_balance(_uid uuid) RETURNS numeric LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT round(
 coalesce((SELECT sum(amount) FROM public.checkins WHERE user_id=_uid AND NOT paid),0)
 + coalesce((SELECT sum(amount) FROM public.code_rewards WHERE user_id=_uid),0)
 + coalesce((SELECT sum(amount) FROM public.referral_spins WHERE user_id=_uid AND spun_at IS NOT NULL),0)
 + coalesce((SELECT sum(e.amount) FROM public.investment_earnings e JOIN public.investments i ON i.id=e.investment_id WHERE e.user_id=_uid AND i.user_id=_uid AND now() >= i.confirmed_at+make_interval(days=>public.investment_cycle_days(i.plan_id))),0)
 + coalesce((SELECT sum(a.amount) FROM public.earning_adjustments a JOIN public.investments i ON i.id=a.investment_id WHERE a.user_id=_uid AND i.user_id=_uid AND now() >= i.confirmed_at+make_interval(days=>public.investment_cycle_days(i.plan_id))),0)
 - coalesce((SELECT sum(amount) FROM public.withdrawals WHERE user_id=_uid AND investment_id IS NULL AND status IN ('pendente','pago')),0),2);
$$;
REVOKE ALL ON FUNCTION public.earnings_account_balance(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.earnings_account_balance(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.my_withdrawal_balance() RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN public.earnings_account_balance(auth.uid());
END $$;
CREATE OR REPLACE FUNCTION public.admin_customer_balances() RETURNS TABLE(user_id uuid,balance numeric) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY WITH credits AS (
 SELECT c.user_id,c.amount FROM public.checkins c WHERE NOT c.paid
 UNION ALL SELECT c.user_id,c.amount FROM public.code_rewards c
 UNION ALL SELECT s.user_id,s.amount FROM public.referral_spins s WHERE s.spun_at IS NOT NULL
 UNION ALL SELECT e.user_id,e.amount FROM public.investment_earnings e JOIN public.investments i ON i.id=e.investment_id AND i.user_id=e.user_id WHERE now() >= i.confirmed_at+make_interval(days=>public.investment_cycle_days(i.plan_id))
 UNION ALL SELECT a.user_id,a.amount FROM public.earning_adjustments a JOIN public.investments i ON i.id=a.investment_id AND i.user_id=a.user_id WHERE now() >= i.confirmed_at+make_interval(days=>public.investment_cycle_days(i.plan_id))
 UNION ALL SELECT w.user_id,-w.amount FROM public.withdrawals w WHERE w.investment_id IS NULL AND w.status IN ('pendente','pago')
 ), totals AS (SELECT c.user_id,sum(c.amount) AS amount FROM credits c GROUP BY c.user_id)
 SELECT p.user_id,round(coalesce(t.amount,0),2) FROM public.profiles p LEFT JOIN totals t ON t.user_id=p.user_id;
END $$;
CREATE FUNCTION public.correct_daily_earning(_earning_id uuid,_corrected_amount numeric,_expected_amount numeric,_reason text,_request_id uuid) RETURNS public.earning_adjustments LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _e public.investment_earnings; _i public.investments; _a public.earning_adjustments; _current numeric; _delta numeric;
BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 IF _corrected_amount IS NULL OR _corrected_amount < 0 OR _corrected_amount > 1000000 OR round(_corrected_amount,2)<>_corrected_amount OR _corrected_amount::text IN ('NaN','Infinity','-Infinity') THEN RAISE EXCEPTION 'Informe um valor válido com até duas casas decimais.'; END IF;
 IF _reason IS NULL OR length(trim(_reason)) NOT BETWEEN 3 AND 300 OR _request_id IS NULL THEN RAISE EXCEPTION 'Informe o motivo da correção.'; END IF;
 SELECT * INTO _e FROM public.investment_earnings WHERE id=_earning_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Rendimento não encontrado.'; END IF;
 IF _e.user_id=auth.uid() THEN RAISE EXCEPTION 'Não é permitido corrigir rendimentos da própria conta.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_e.user_id::text,0));
 SELECT * INTO _a FROM public.earning_adjustments WHERE request_id=_request_id;
 IF FOUND THEN
 IF _a.earning_id<>_earning_id OR _a.created_by<>auth.uid() OR _a.corrected_amount<>_corrected_amount OR _a.reason<>trim(_reason) THEN RAISE EXCEPTION 'Solicitação de correção inválida.'; END IF;
 RETURN _a; END IF;
 SELECT * INTO _i FROM public.investments WHERE id=_e.investment_id FOR UPDATE;
 IF _i.cancelled_at IS NOT NULL OR _i.status<>'ativo' OR _i.confirmed_at IS NULL THEN RAISE EXCEPTION 'Plano cancelado ou não confirmado: correção bloqueada.'; END IF;
 IF EXISTS(SELECT 1 FROM public.account_bans WHERE user_id=_e.user_id) THEN RAISE EXCEPTION 'Conta bloqueada: correção indisponível.'; END IF;
 IF EXISTS(SELECT 1 FROM public.withdrawals WHERE investment_id=_i.id AND status IN ('pendente','pago')) THEN RAISE EXCEPTION 'Este plano possui resgate solicitado ou pago.'; END IF;
 SELECT amount INTO _current FROM public.investment_earnings WHERE id=_earning_id FOR UPDATE;
 _current:=_current+coalesce((SELECT sum(amount) FROM public.earning_adjustments WHERE earning_id=_earning_id),0);
 IF _expected_amount IS NULL OR _expected_amount<>_current THEN RAISE EXCEPTION 'O rendimento mudou. Atualize os dados antes de corrigir.'; END IF;
 _delta:=_corrected_amount-_current;
 IF _delta=0 THEN RAISE EXCEPTION 'Informe um valor diferente do atual.'; END IF;
 IF _delta<0 AND now()>=_i.confirmed_at+make_interval(days=>public.investment_cycle_days(_i.plan_id)) AND public.earnings_account_balance(_e.user_id)+_delta<0 THEN RAISE EXCEPTION 'A redução ultrapassa o saldo disponível. Valores já sacados ou reservados não podem ser descontados.'; END IF;
 INSERT INTO public.earning_adjustments(earning_id,investment_id,user_id,amount,previous_amount,corrected_amount,reason,created_by,request_id) VALUES(_e.id,_i.id,_e.user_id,_delta,_current,_corrected_amount,trim(_reason),auth.uid(),_request_id) RETURNING * INTO _a;
 RETURN _a;
END $$;
REVOKE ALL ON FUNCTION public.correct_daily_earning(uuid,numeric,numeric,text,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.correct_daily_earning(uuid,numeric,numeric,text,uuid) TO authenticated, service_role;