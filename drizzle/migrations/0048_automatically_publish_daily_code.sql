-- Daily codes are generated and made available automatically when a signed-in user
-- requests the daily-code endpoint. The existing published_at trigger broadcasts to users.
CREATE OR REPLACE FUNCTION public.published_daily_code()
RETURNS public.daily_codes
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _row public.daily_codes;
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Entre na sua conta para ver o código.';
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
REVOKE ALL ON FUNCTION public.published_daily_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.published_daily_code() TO authenticated, service_role;

-- There is no longer a manual administrator publishing action.
DROP FUNCTION IF EXISTS public.publish_daily_code();

NOTIFY pgrst, 'reload schema';
