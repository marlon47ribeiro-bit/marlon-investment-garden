-- Repair daily-code publication and redemption in one forward migration.
-- published_daily_code must remain VOLATILE because it updates published_at.
CREATE OR REPLACE FUNCTION public.published_daily_code()
RETURNS public.daily_codes
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _now timestamp := clock_timestamp() AT TIME ZONE 'America/Sao_Paulo';
  _row public.daily_codes;
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Entre na sua conta para ver o código.';
  END IF;

  IF _now::time < time '10:00' THEN
    RETURN NULL;
  END IF;

  _row := public.ensure_daily_code();
  IF _row.code_date <> _now::date THEN
    RAISE EXCEPTION 'Não foi possível carregar o código de hoje. Tente novamente.';
  END IF;

  UPDATE public.daily_codes
  SET published_at = COALESCE(published_at, clock_timestamp())
  WHERE code_date = _row.code_date
  RETURNING * INTO _row;

  RETURN _row;
END;
$$;
REVOKE ALL ON FUNCTION public.published_daily_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.published_daily_code() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.redeem_daily_code(_code text)
RETURNS public.code_rewards
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _now timestamp := clock_timestamp() AT TIME ZONE 'America/Sao_Paulo';
  _today public.daily_codes;
  _row public.code_rewards;
BEGIN
  PERFORM public.assert_account_access();
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Entre na sua conta para usar o código.';
  END IF;
  IF _now::time < time '10:00' THEN
    RAISE EXCEPTION 'O código diário estará disponível a partir das 10:00 (horário de Brasília).';
  END IF;

  _today := public.ensure_daily_code();
  IF _today.code_date <> _now::date THEN
    RAISE EXCEPTION 'O código diário mudou. Atualize a página e tente novamente.';
  END IF;

  -- Serialize all redemptions for today's code so the shared limit cannot be exceeded.
  PERFORM pg_advisory_xact_lock(hashtextextended('daily_code_' || _today.code_date::text, 0));

  SELECT * INTO _today
  FROM public.daily_codes
  WHERE code_date = _now::date
  FOR UPDATE;

  IF _today.published_at IS NULL THEN
    RAISE EXCEPTION 'O código diário ainda não foi disponibilizado.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.code_rewards
    WHERE user_id = _uid AND code_date = _today.code_date
  ) THEN
    RAISE EXCEPTION 'Você já usou o código de hoje. Volte amanhã.';
  END IF;
  IF _code IS NULL OR upper(trim(_code)) <> upper(_today.code) THEN
    RAISE EXCEPTION 'Código inválido ou expirado.';
  END IF;
  IF (SELECT count(*) FROM public.code_rewards WHERE code_date = _today.code_date) >= 50 THEN
    RAISE EXCEPTION 'Os 50 resgates do código de hoje já acabaram. Volte amanhã.';
  END IF;

  INSERT INTO public.code_rewards(user_id, code_date, amount)
  VALUES (_uid, _today.code_date, (floor(random() * 101) + 50) / 100.0)
  RETURNING * INTO _row;

  RETURN _row;
END;
$$;
REVOKE ALL ON FUNCTION public.redeem_daily_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_daily_code(text) TO authenticated;

NOTIFY pgrst, 'reload schema';
