ALTER TABLE public.daily_codes
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

CREATE OR REPLACE FUNCTION public.ensure_daily_code()
RETURNS public.daily_codes
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  _d date := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
  _row public.daily_codes;
BEGIN
  INSERT INTO public.daily_codes(code_date, code)
  VALUES (_d, upper(substr(md5(gen_random_uuid()::text), 1, 8)))
  ON CONFLICT (code_date) DO NOTHING;

  SELECT * INTO _row FROM public.daily_codes WHERE code_date = _d;
  RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.ensure_daily_code() FROM PUBLIC, anon, authenticated;
