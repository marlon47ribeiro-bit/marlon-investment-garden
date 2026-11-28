ALTER TABLE public.daily_codes
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

CREATE OR REPLACE FUNCTION public.publish_daily_code()
RETURNS public.daily_codes
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _row public.daily_codes;
BEGIN
  PERFORM public.assert_account_access();
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso restrito.';
  END IF;

  _row := public.ensure_daily_code();
  UPDATE public.daily_codes
  SET published_at = clock_timestamp()
  WHERE code_date = _row.code_date AND published_at IS NULL
  RETURNING * INTO _row;

  IF NOT FOUND THEN
    SELECT * INTO _row FROM public.daily_codes
    WHERE code_date = (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  END IF;

  RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.publish_daily_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_daily_code() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.published_daily_code()
RETURNS public.daily_codes
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _row public.daily_codes;
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para ver o código.'; END IF;

  SELECT * INTO _row FROM public.daily_codes
  WHERE code_date = (now() AT TIME ZONE 'America/Sao_Paulo')::date
    AND published_at IS NOT NULL;
  RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.published_daily_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.published_daily_code() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.notify_daily_code_published()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _recipient uuid;
BEGIN
  IF OLD.published_at IS NULL AND NEW.published_at IS NOT NULL THEN
    FOR _recipient IN
      SELECT p.user_id FROM public.profiles p
      WHERE NOT EXISTS (SELECT 1 FROM public.account_bans b WHERE b.user_id = p.user_id)
    LOOP
      PERFORM realtime.send('{}'::jsonb, 'daily-code-published', 'daily-code:' || _recipient::text, true);
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_daily_code_published() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS notify_daily_code_published ON public.daily_codes;
CREATE TRIGGER notify_daily_code_published
AFTER UPDATE OF published_at ON public.daily_codes
FOR EACH ROW EXECUTE FUNCTION public.notify_daily_code_published();

DROP POLICY IF EXISTS "Users receive own daily-code doorbell" ON realtime.messages;
CREATE POLICY "Users receive own daily-code doorbell" ON realtime.messages
FOR SELECT TO authenticated
USING (public.account_access_allowed() AND realtime.topic() = 'daily-code:' || auth.uid()::text);
