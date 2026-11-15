CREATE TABLE public.plan_expiry_reads (investment_id uuid PRIMARY KEY REFERENCES public.investments(id), user_id uuid NOT NULL REFERENCES public.profiles(user_id), read_at timestamptz NOT NULL DEFAULT clock_timestamp());
GRANT SELECT ON public.plan_expiry_reads TO authenticated;
GRANT ALL ON public.plan_expiry_reads TO service_role;
ALTER TABLE public.plan_expiry_reads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner reads expiry acknowledgements" ON public.plan_expiry_reads FOR SELECT TO authenticated USING(user_id=auth.uid() AND public.account_access_allowed());
CREATE OR REPLACE FUNCTION public.my_plan_expiry_notices() RETURNS TABLE(investment_id uuid, plan_name text, expires_at timestamptz, read_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public AS $$ BEGIN
PERFORM public.assert_account_access();
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta.'; END IF;
RETURN QUERY SELECT i.id,i.contracted_plan_name,i.confirmed_at+make_interval(days=>i.contracted_duration_days),r.read_at FROM public.investments i LEFT JOIN public.plan_expiry_reads r ON r.investment_id=i.id AND r.user_id=auth.uid() WHERE i.user_id=auth.uid() AND i.status='ativo' AND i.cancelled_at IS NULL AND i.confirmed_at IS NOT NULL AND i.contracted_duration_days IS NOT NULL ORDER BY i.confirmed_at+make_interval(days=>i.contracted_duration_days) DESC;
END $$;
REVOKE ALL ON FUNCTION public.my_plan_expiry_notices() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.my_plan_expiry_notices() TO authenticated;
CREATE OR REPLACE FUNCTION public.mark_plan_expiry_read(_investment_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
PERFORM public.assert_account_access();
IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta.'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.investments i WHERE i.id=_investment_id AND i.user_id=auth.uid() AND i.status='ativo' AND i.cancelled_at IS NULL AND i.confirmed_at+make_interval(days=>i.contracted_duration_days)<=clock_timestamp()) THEN RAISE EXCEPTION 'Aviso indisponível.'; END IF;
INSERT INTO public.plan_expiry_reads(investment_id,user_id) VALUES(_investment_id,auth.uid()) ON CONFLICT(investment_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.mark_plan_expiry_read(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.mark_plan_expiry_read(uuid) TO authenticated;