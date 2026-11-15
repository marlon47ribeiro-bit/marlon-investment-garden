CREATE OR REPLACE FUNCTION public.confirmed_investment_banner()
RETURNS TABLE(client_code text, amount numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.assert_account_access();
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 RETURN QUERY SELECT p.code, i.amount FROM public.investments i
 JOIN public.profiles p ON p.user_id=i.user_id
 WHERE i.status='ativo' AND i.confirmed_at IS NOT NULL AND i.amount>0
 AND i.plan_id<>'gratis-3' AND i.cancelled_at IS NULL
 ORDER BY i.confirmed_at DESC, i.id DESC LIMIT 20;
END $$;
REVOKE ALL ON FUNCTION public.confirmed_investment_banner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirmed_investment_banner() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.notify_confirmed_investment_banner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _recipient uuid;
BEGIN
 IF NEW.amount>0 AND NEW.plan_id<>'gratis-3' AND (
 (NEW.status='ativo' AND NEW.confirmed_at IS NOT NULL AND NEW.cancelled_at IS NULL AND
 (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status OR OLD.confirmed_at IS DISTINCT FROM NEW.confirmed_at))
 OR (TG_OP='UPDATE' AND OLD.cancelled_at IS DISTINCT FROM NEW.cancelled_at AND NEW.confirmed_at IS NOT NULL)
 ) THEN
 FOR _recipient IN SELECT p.user_id FROM public.profiles p WHERE NOT EXISTS (SELECT 1 FROM public.account_bans b WHERE b.user_id=p.user_id) LOOP
 PERFORM realtime.send('{}'::jsonb, 'confirmed-investment', 'confirmed-investments:' || _recipient::text, true);
 END LOOP;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_confirmed_investment_banner() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER notify_confirmed_investment_banner AFTER INSERT OR UPDATE OF status, confirmed_at, cancelled_at ON public.investments FOR EACH ROW EXECUTE FUNCTION public.notify_confirmed_investment_banner();
CREATE POLICY "Customers receive own investment banner doorbell" ON realtime.messages FOR SELECT TO authenticated USING (realtime.topic() = 'confirmed-investments:' || auth.uid()::text AND public.account_access_allowed());