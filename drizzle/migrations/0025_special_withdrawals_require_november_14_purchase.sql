CREATE FUNCTION public.special_withdrawal_eligible(_at timestamptz) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
SELECT auth.uid() IS NOT NULL AND ( (_at AT TIME ZONE 'America/Sao_Paulo')::date <> date '2026-11-15' OR EXISTS(SELECT 1 FROM public.investments WHERE user_id=auth.uid() AND status='ativo' AND cancelled_at IS NULL AND amount>0 AND plan_id<>'gratis-3' AND (created_at AT TIME ZONE 'America/Sao_Paulo')::date=date '2026-11-14' AND (confirmed_at AT TIME ZONE 'America/Sao_Paulo')::date=date '2026-11-14'));
$$;
REVOKE ALL ON FUNCTION public.special_withdrawal_eligible(timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.special_withdrawal_eligible(timestamptz) TO authenticated,service_role;
CREATE FUNCTION public.assert_special_withdrawal_eligible() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.special_withdrawal_eligible(clock_timestamp()) THEN RAISE EXCEPTION 'Os saques de 15/11 são exclusivos para clientes com plano pago comprado e confirmado em 14/11, no horário de Brasília.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.assert_special_withdrawal_eligible() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.assert_special_withdrawal_eligible() TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.enforce_withdrawal_window() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.withdrawal_window_open(clock_timestamp()) THEN RAISE EXCEPTION 'Saques: em 15/11/2026, das 08:30 até antes das 09:30; nos demais dias, segunda a sexta das 10:00 até antes das 17:00 (Brasília).'; END IF;
IF (clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date=date '2026-11-15' AND (auth.uid() IS DISTINCT FROM NEW.user_id) THEN RAISE EXCEPTION 'O saque especial deve ser solicitado pelo próprio cliente.'; END IF;
PERFORM public.assert_special_withdrawal_eligible(); RETURN NEW;
END $$;
DO $$ DECLARE _fn record; _definition text; BEGIN FOR _fn IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('request_withdrawal','request_investment_redemption') LOOP _definition:=pg_get_functiondef(_fn.oid); _definition:=replace(_definition,'PERFORM public.assert_account_access();','PERFORM public.assert_account_access(); PERFORM public.assert_special_withdrawal_eligible();'); EXECUTE _definition; END LOOP; END $$;