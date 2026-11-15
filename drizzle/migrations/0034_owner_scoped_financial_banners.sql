CREATE OR REPLACE FUNCTION public.confirmed_investment_banner()
RETURNS TABLE(client_code text,amount numeric) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public
AS $$ BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY SELECT p.code,i.amount FROM public.investments i JOIN public.profiles p ON p.user_id=i.user_id
 WHERE (i.user_id=auth.uid() OR public.has_role(auth.uid(),'admin')) AND i.status='ativo' AND i.confirmed_at IS NOT NULL AND i.amount>0 AND i.plan_id<>'gratis-3' AND i.cancelled_at IS NULL
 ORDER BY i.confirmed_at DESC,i.id DESC LIMIT 20;
END $$;
CREATE OR REPLACE FUNCTION public.confirmed_investment_banner_with_time()
RETURNS TABLE(client_code text,amount numeric,invested_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public
AS $$ BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY SELECT p.code,i.amount,i.created_at FROM public.investments i JOIN public.profiles p ON p.user_id=i.user_id
 WHERE (i.user_id=auth.uid() OR public.has_role(auth.uid(),'admin')) AND i.status='ativo' AND i.confirmed_at IS NOT NULL AND i.amount>0 AND i.plan_id<>'gratis-3' AND i.cancelled_at IS NULL
 ORDER BY i.confirmed_at DESC,i.id DESC LIMIT 20;
END $$;
CREATE OR REPLACE FUNCTION public.paid_withdrawal_banner()
RETURNS TABLE(client_code text,amount numeric) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public
AS $$ BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY SELECT p.code,w.net_amount FROM public.withdrawals w JOIN public.profiles p ON p.user_id=w.user_id
 WHERE (w.user_id=auth.uid() OR public.has_role(auth.uid(),'admin')) AND w.status='pago'
 ORDER BY w.processed_at DESC NULLS LAST,w.requested_at DESC,w.id LIMIT 20;
END $$;
CREATE OR REPLACE FUNCTION public.paid_withdrawal_banner_with_time()
RETURNS TABLE(client_code text,amount numeric,paid_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public
AS $$ BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY SELECT p.code,w.net_amount,w.processed_at FROM public.withdrawals w JOIN public.profiles p ON p.user_id=w.user_id
 WHERE (w.user_id=auth.uid() OR public.has_role(auth.uid(),'admin')) AND w.status='pago'
 ORDER BY w.processed_at DESC NULLS LAST,w.requested_at DESC,w.id LIMIT 20;
END $$;
REVOKE ALL ON FUNCTION public.confirmed_investment_banner(), public.confirmed_investment_banner_with_time(), public.paid_withdrawal_banner(), public.paid_withdrawal_banner_with_time() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.confirmed_investment_banner(), public.confirmed_investment_banner_with_time(), public.paid_withdrawal_banner(), public.paid_withdrawal_banner_with_time() TO authenticated,service_role;