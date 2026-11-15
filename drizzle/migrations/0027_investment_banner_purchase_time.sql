CREATE OR REPLACE FUNCTION public.confirmed_investment_banner_with_time()
RETURNS TABLE(client_code text, amount numeric, invested_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY SELECT p.code, i.amount, i.created_at FROM public.investments i
 JOIN public.profiles p ON p.user_id=i.user_id
 WHERE i.status='ativo' AND i.confirmed_at IS NOT NULL AND i.amount>0
 AND i.plan_id<>'gratis-3' AND i.cancelled_at IS NULL
 ORDER BY i.confirmed_at DESC, i.id DESC LIMIT 20;
END $$;
REVOKE ALL ON FUNCTION public.confirmed_investment_banner_with_time() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirmed_investment_banner_with_time() TO authenticated, service_role;
COMMENT ON FUNCTION public.confirmed_investment_banner() IS 'DEPRECATED: use confirmed_investment_banner_with_time for purchase date and time; retained for existing clients';