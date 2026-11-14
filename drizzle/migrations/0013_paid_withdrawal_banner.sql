CREATE OR REPLACE FUNCTION public.paid_withdrawal_banner()
RETURNS TABLE(client_code text, amount numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY SELECT p.code, w.net_amount FROM public.withdrawals w
 JOIN public.profiles p ON p.user_id=w.user_id
 WHERE w.status='pago'
 ORDER BY w.processed_at DESC NULLS LAST,w.requested_at DESC,w.id
 LIMIT 20;
END $$;
REVOKE ALL ON FUNCTION public.paid_withdrawal_banner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.paid_withdrawal_banner() TO authenticated, service_role;