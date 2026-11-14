CREATE OR REPLACE FUNCTION public.admin_customer_balances()
RETURNS TABLE(user_id uuid, balance numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY
 WITH credits AS (
 SELECT c.user_id, c.amount FROM public.checkins c WHERE NOT c.paid
 UNION ALL SELECT c.user_id,c.amount FROM public.code_rewards c
 UNION ALL SELECT s.user_id,s.amount FROM public.referral_spins s WHERE s.spun_at IS NOT NULL
 UNION ALL SELECT e.user_id,e.amount FROM public.investment_earnings e JOIN public.investments i ON i.id=e.investment_id AND i.user_id=e.user_id WHERE now() >= i.confirmed_at + make_interval(days=>public.investment_cycle_days(i.plan_id))
 UNION ALL SELECT w.user_id,-w.amount FROM public.withdrawals w WHERE w.investment_id IS NULL AND w.status IN ('pendente','pago')
 ), totals AS (SELECT c.user_id,sum(c.amount) AS amount FROM credits c GROUP BY c.user_id)
 SELECT p.user_id,round(coalesce(t.amount,0),2) FROM public.profiles p LEFT JOIN totals t ON t.user_id=p.user_id;
END $$;
REVOKE ALL ON FUNCTION public.admin_customer_balances() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_customer_balances() TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.notify_admin_balance_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _admin uuid;
BEGIN
 FOR _admin IN SELECT r.user_id FROM public.user_roles r WHERE r.role='admin' LOOP
  PERFORM realtime.send('{}'::jsonb,'balance-changed','admin-balances:'||_admin::text,true);
 END LOOP;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.notify_admin_balance_change() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER admin_balances_checkins AFTER INSERT OR UPDATE OR DELETE ON public.checkins FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_balance_change();
CREATE TRIGGER admin_balances_codes AFTER INSERT OR UPDATE OR DELETE ON public.code_rewards FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_balance_change();
CREATE TRIGGER admin_balances_spins AFTER INSERT OR UPDATE OR DELETE ON public.referral_spins FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_balance_change();
CREATE TRIGGER admin_balances_earnings AFTER INSERT OR UPDATE OR DELETE ON public.investment_earnings FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_balance_change();
CREATE TRIGGER admin_balances_withdrawals AFTER INSERT OR UPDATE OR DELETE ON public.withdrawals FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_balance_change();
CREATE TRIGGER admin_balances_investments AFTER INSERT OR UPDATE OR DELETE ON public.investments FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_balance_change();
CREATE TRIGGER admin_balances_profiles AFTER INSERT OR UPDATE OR DELETE ON public.profiles FOR EACH STATEMENT EXECUTE FUNCTION public.notify_admin_balance_change();
CREATE POLICY "Admins receive own balance doorbells" ON realtime.messages FOR SELECT TO authenticated USING (realtime.topic()='admin-balances:'||auth.uid()::text AND public.has_role(auth.uid(),'admin'));