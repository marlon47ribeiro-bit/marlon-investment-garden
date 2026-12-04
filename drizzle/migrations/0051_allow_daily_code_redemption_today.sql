-- Permite o código diário atual sem bloqueio de horário.
-- Mantém o limite de 50 resgates e impede duplicidade por usuário.
CREATE OR REPLACE FUNCTION public.redeem_daily_code(_code text)
RETURNS public.code_rewards
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _uid uuid := auth.uid();
  _today public.daily_codes;
  _row public.code_rewards;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Entre na sua conta para usar o código.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text, 0));
  _today := public.ensure_daily_code();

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
END $$;
REVOKE ALL ON FUNCTION public.redeem_daily_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_daily_code(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.published_daily_code()
RETURNS public.daily_codes
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _row public.daily_codes;
  _today date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Entre na sua conta para ver o código.';
  END IF;

  _row := public.ensure_daily_code();

  UPDATE public.daily_codes
  SET published_at = COALESCE(published_at, clock_timestamp())
  WHERE code_date = _today
  RETURNING * INTO _row;

  RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.published_daily_code() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.published_daily_code() TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
