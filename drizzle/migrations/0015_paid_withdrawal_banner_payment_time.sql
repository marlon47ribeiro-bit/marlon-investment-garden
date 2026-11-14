CREATE OR REPLACE FUNCTION public.paid_withdrawal_banner_with_time()
RETURNS TABLE(client_code text, amount numeric, paid_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY SELECT p.code, w.net_amount, w.processed_at FROM public.withdrawals w
 JOIN public.profiles p ON p.user_id=w.user_id
 WHERE w.status='pago'
 ORDER BY w.processed_at DESC NULLS LAST,w.requested_at DESC,w.id
 LIMIT 20;
END $$;
REVOKE ALL ON FUNCTION public.paid_withdrawal_banner_with_time() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.paid_withdrawal_banner_with_time() TO authenticated, service_role;
COMMENT ON FUNCTION public.paid_withdrawal_banner() IS 'DEPRECATED: replaced by paid_withdrawal_banner_with_time; retained for deployed clients.';