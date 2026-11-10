CREATE TABLE IF NOT EXISTS public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text,
  code text NOT NULL UNIQUE,
  referred_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin read profiles" ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.new_profile_code() RETURNS text LANGUAGE plpgsql SET search_path = public AS $$
DECLARE _c text;
BEGIN
  LOOP
    _c := upper(substr(md5(gen_random_uuid()::text), 1, 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE code = _c);
  END LOOP;
  RETURN _c;
END $$;

CREATE OR REPLACE FUNCTION public.handle_new_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ref uuid;
BEGIN
  SELECT user_id INTO _ref FROM public.profiles WHERE code = upper(coalesce(NEW.raw_user_meta_data->>'ref', ''));
  INSERT INTO public.profiles (user_id, email, code, referred_by)
  VALUES (NEW.id, NEW.email, public.new_profile_code(), _ref)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_profile() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_profile ON auth.users;
CREATE TRIGGER on_auth_user_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_profile();

-- Indicação para quem entrou pelo Google (sem metadados): só define uma vez, nunca a si mesmo
CREATE OR REPLACE FUNCTION public.set_referrer(_code text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _ref uuid;
BEGIN
  SELECT user_id INTO _ref FROM public.profiles WHERE code = upper(trim(_code));
  IF _ref IS NULL OR _ref = auth.uid() THEN RETURN false; END IF;
  UPDATE public.profiles SET referred_by = _ref
   WHERE user_id = auth.uid() AND referred_by IS NULL AND created_at > now() - interval '1 day';
  RETURN FOUND;
END $$;
REVOKE EXECUTE ON FUNCTION public.set_referrer(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_referrer(text) TO authenticated;

INSERT INTO public.profiles (user_id, email, code)
SELECT u.id, u.email, public.new_profile_code() FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.user_id = u.id);