CREATE OR REPLACE FUNCTION public.notify_paid_withdrawal_banner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _recipient uuid;
BEGIN
 IF NEW.status='pago' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
   FOR _recipient IN SELECT user_id FROM public.profiles LOOP
     PERFORM realtime.send('{}'::jsonb, 'paid-withdrawal', 'paid-withdrawals:' || _recipient::text, true);
   END LOOP;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_paid_withdrawal_banner() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER notify_paid_withdrawal_banner AFTER INSERT OR UPDATE OF status ON public.withdrawals
FOR EACH ROW EXECUTE FUNCTION public.notify_paid_withdrawal_banner();
CREATE POLICY "Customers receive own paid withdrawal doorbell" ON realtime.messages
FOR SELECT TO authenticated USING (realtime.topic() = 'paid-withdrawals:' || auth.uid()::text);