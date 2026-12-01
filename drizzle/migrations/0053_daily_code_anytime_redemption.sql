-- Daily codes are generated, published, and redeemable at any time of day.
-- Keep the existing per-user and shared daily limits and serialize concurrent claims.
CREATE OR REPLACE FUNCTION public.published_daily_code()
RETURNS public.daily_codes
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _today date := (clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  _row public.daily_codes;
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Entre na sua conta para ver o código.';
  END IF;

  _row := public.ensure_daily_code();
  IF _row.code_date <> _today THEN
    RAISE EXCEPTION 'Não foi possível carregar o código de hoje. Tente novamente.';
  END IF;

  UPDATE public.daily_codes
  SET published_at = COALESCE(published_at, clock_timestamp())
  WHERE code_date = _today
  RETURNING * INTO _row;

  RETURN _row;
END;
$$;

CREATE OR REPLACE FUNCTION public.redeem_daily_code(_code text)
RETURNS public.code_rewards
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  _uid uuid := auth.uid();
  _today date := (clock_timestamp() AT TIME ZONE 'America/Sao_Paulo')::date;
  _daily public.daily_codes;
  _row public.code_rewards;
BEGIN
  PERFORM public.assert_account_access();
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Entre na sua conta para usar o código.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('daily_code_' || _today::text, 0));
  _daily := public.ensure_daily_code();

  SELECT * INTO _daily
  FROM public.daily_codes
  WHERE code_date = _today
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não foi possível gerar o código de hoje. Tente novamente.';
  END IF;

  -- A resgate attempt also publishes the daily code; it is not gated by a clock time.
  UPDATE public.daily_codes
  SET published_at = COALESCE(published_at, clock_timestamp())
  WHERE code_date = _today
  RETURNING * INTO _daily;

  IF EXISTS (
    SELECT 1 FROM public.code_rewards
    WHERE user_id = _uid AND code_date = _today
  ) THEN
    RAISE EXCEPTION 'Você já usou o código de hoje. Volte amanhã.';
  END IF;

  IF _code IS NULL OR upper(btrim(_code)) <> upper(_daily.code) THEN
    RAISE EXCEPTION 'Código inválido ou expirado.';
  END IF;

  IF (SELECT count(*) FROM public.code_rewards WHERE code_date = _today) >= 50 THEN
    RAISE EXCEPTION 'Os 50 resgates do código de hoje já acabaram. Volte amanhã.';
  END IF;

  INSERT INTO public.code_rewards(user_id, code_date, amount)
  VALUES (_uid, _today, (floor(random() * 101) + 50) / 100.0)
  RETURNING * INTO _row;

  RETURN _row;
END;
$$;

REVOKE ALL ON FUNCTION public.published_daily_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.published_daily_code() TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.redeem_daily_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_daily_code(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
