CREATE OR REPLACE FUNCTION public.redeem_daily_code(_code text) RETURNS public.code_rewards
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid := auth.uid(); _today public.daily_codes; _row public.code_rewards;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para usar o código.'; END IF;
 _today := public.ensure_daily_code();
 PERFORM pg_advisory_xact_lock(hashtextextended('daily_code_' || _today.code_date::text,0));
 IF EXISTS (SELECT 1 FROM public.code_rewards WHERE user_id=_uid AND code_date=_today.code_date) THEN
  RAISE EXCEPTION 'Você já usou o código de hoje. Volte amanhã.'; END IF;
 IF _code IS NULL OR upper(trim(_code)) <> _today.code THEN RAISE EXCEPTION 'Código inválido ou expirado.'; END IF;
 IF (SELECT count(*) FROM public.code_rewards WHERE code_date=_today.code_date) >= 50 THEN
  RAISE EXCEPTION 'Os 50 resgates do código de hoje já acabaram. Volte amanhã.'; END IF;
 INSERT INTO public.code_rewards(user_id, code_date, amount)
 VALUES (_uid, _today.code_date, (floor(random()*101)+50)/100.0) RETURNING * INTO _row;
 RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.redeem_daily_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.redeem_daily_code(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.daily_code_remaining() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
 SELECT greatest(0, 50 - count(*))::int FROM public.code_rewards
 WHERE code_date = (now() AT TIME ZONE 'America/Sao_Paulo')::date
$$;
REVOKE ALL ON FUNCTION public.daily_code_remaining() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.daily_code_remaining() TO authenticated;