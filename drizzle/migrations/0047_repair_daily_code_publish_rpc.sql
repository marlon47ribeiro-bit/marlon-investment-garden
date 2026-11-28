-- Recreate the publishing RPC as a forward fix and explicitly refresh PostgREST's schema cache.
-- This is intentionally idempotent so it can also repair a deployment where the
-- earlier migration was applied incompletely or the API cache was not refreshed.
CREATE OR REPLACE FUNCTION public.publish_daily_code()
RETURNS public.daily_codes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.daily_codes;
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso restrito.';
  END IF;

  _row := public.ensure_daily_code();
  UPDATE public.daily_codes
  SET published_at = COALESCE(published_at, clock_timestamp())
  WHERE code_date = _row.code_date
  RETURNING * INTO _row;

  RETURN _row;
END;
$$;

REVOKE ALL ON FUNCTION public.publish_daily_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_daily_code() TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
