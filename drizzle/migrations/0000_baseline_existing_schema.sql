-- Baseline: recreates the existing schema. Idempotent: safe on a database that already has it.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type t JOIN pg_namespace n ON n.oid=t.typnamespace WHERE t.typname='app_role' AND n.nspname='public') THEN
    CREATE TYPE public.app_role AS ENUM ('admin', 'user');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text,
  amount numeric NOT NULL,
  paid boolean NOT NULL DEFAULT false,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS checkins_user_created_idx ON public.checkins (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text,
  plan_id text NOT NULL,
  amount numeric NOT NULL,
  status text NOT NULL DEFAULT 'pendente',
  created_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  CONSTRAINT investments_status_check CHECK (status IN ('pendente','ativo','recusado'))
);

CREATE TABLE IF NOT EXISTS public.withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text,
  amount numeric NOT NULL CONSTRAINT withdrawals_amount_check CHECK (amount >= 10),
  fee numeric NOT NULL CONSTRAINT withdrawals_fee_check CHECK (fee >= 0),
  net_amount numeric NOT NULL CONSTRAINT withdrawals_net_amount_check CHECK (net_amount >= 0),
  pix_key text NOT NULL CONSTRAINT withdrawals_pix_key_check CHECK (char_length(trim(pix_key)) BETWEEN 3 AND 140),
  status text NOT NULL DEFAULT 'pendente' CONSTRAINT withdrawals_status_check CHECK (status IN ('pendente','pago','recusado')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  rejection_reason text,
  user_seen_at timestamptz
);

GRANT ALL ON public.user_roles, public.checkins, public.investments, public.withdrawals TO anon, authenticated, service_role;

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.investments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $function$;

CREATE OR REPLACE FUNCTION public.do_checkin()
 RETURNS checkins LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _last timestamptz;
  _row public.checkins;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Faça login para fazer o check-in.'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(_uid::text));
  SELECT max(created_at) INTO _last FROM public.checkins WHERE user_id = _uid;
  IF _last IS NOT NULL AND _last > now() - interval '24 hours' THEN
    RAISE EXCEPTION 'Próximo check-in liberado em %', to_char(_last + interval '24 hours', 'DD/MM HH24:MI');
  END IF;
  INSERT INTO public.checkins (user_id, user_email, amount)
  VALUES (_uid, auth.jwt() ->> 'email', (floor(random() * 151) + 50) / 100.0)
  RETURNING * INTO _row;
  RETURN _row;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_withdrawals_seen()
 RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO 'public'
AS $function$
  UPDATE public.withdrawals SET user_seen_at = now()
  WHERE user_id = auth.uid() AND status <> 'pendente' AND user_seen_at IS NULL;
$function$;

CREATE OR REPLACE FUNCTION public.request_withdrawal(_amount numeric, _pix_key text)
 RETURNS withdrawals LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  _user_id UUID := auth.uid();
  _agora TIMESTAMP := now() AT TIME ZONE 'America/Sao_Paulo';
  _bonus NUMERIC(12,2);
  _reservado NUMERIC(12,2);
  _fee NUMERIC(12,2);
  _saque public.withdrawals;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'Entre na sua conta para solicitar um saque.';
  END IF;

  IF extract(isodow FROM _agora) NOT BETWEEN 1 AND 5
     OR _agora::time < time '10:00'
     OR _agora::time >= time '17:00' THEN
    RAISE EXCEPTION 'Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de São Paulo).';
  END IF;

  IF _amount IS NULL OR _amount < 10 THEN
    RAISE EXCEPTION 'O valor mínimo para saque é R$ 10,00.';
  END IF;

  IF _amount > 1000000 OR round(_amount, 2) <> _amount THEN
    RAISE EXCEPTION 'Informe um valor válido, com no máximo duas casas decimais.';
  END IF;

  IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN
    RAISE EXCEPTION 'Informe uma chave Pix válida.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(_user_id::text, 0));

  SELECT coalesce(sum(c.amount), 0) INTO _bonus
  FROM public.checkins c
  WHERE c.user_id = _user_id AND c.paid = false;

  SELECT coalesce(sum(w.amount), 0) INTO _reservado
  FROM public.withdrawals w
  WHERE w.user_id = _user_id AND w.status IN ('pendente', 'pago');

  IF _bonus - _reservado < _amount THEN
    RAISE EXCEPTION 'Saldo disponível insuficiente para este saque.';
  END IF;

  _fee := round(_amount * 0.10, 2);

  INSERT INTO public.withdrawals (
    user_id, user_email, amount, fee, net_amount, pix_key
  ) VALUES (
    _user_id,
    nullif(auth.jwt() ->> 'email', ''),
    _amount,
    _fee,
    _amount - _fee,
    trim(_pix_key)
  ) RETURNING * INTO _saque;

  RETURN _saque;
END;
$function$;

REVOKE EXECUTE ON FUNCTION public.do_checkin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.mark_withdrawals_seen() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.request_withdrawal(numeric, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.do_checkin() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_withdrawals_seen() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(numeric, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated, service_role;

DO $$
DECLARE p record;
BEGIN
  FOR p IN SELECT * FROM (VALUES
    ('user_roles','Users read own roles','CREATE POLICY "Users read own roles" ON public.user_roles FOR SELECT TO authenticated USING (auth.uid() = user_id)'),
    ('checkins','Users see own checkins','CREATE POLICY "Users see own checkins" ON public.checkins FOR SELECT TO authenticated USING ((user_id = auth.uid()) OR public.has_role(auth.uid(), ''admin''::public.app_role))'),
    ('checkins','Admins update checkins','CREATE POLICY "Admins update checkins" ON public.checkins FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), ''admin''::public.app_role)) WITH CHECK (public.has_role(auth.uid(), ''admin''::public.app_role))'),
    ('investments','Own or admin read','CREATE POLICY "Own or admin read" ON public.investments FOR SELECT TO authenticated USING ((auth.uid() = user_id) OR public.has_role(auth.uid(), ''admin''::public.app_role))'),
    ('investments','Insert own pending','CREATE POLICY "Insert own pending" ON public.investments FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id) AND (status = ''pendente''))'),
    ('investments','Admin update','CREATE POLICY "Admin update" ON public.investments FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), ''admin''::public.app_role)) WITH CHECK (public.has_role(auth.uid(), ''admin''::public.app_role))'),
    ('withdrawals','Users can read own withdrawals','CREATE POLICY "Users can read own withdrawals" ON public.withdrawals FOR SELECT TO authenticated USING (auth.uid() = user_id)'),
    ('withdrawals','Admins can read all withdrawals','CREATE POLICY "Admins can read all withdrawals" ON public.withdrawals FOR SELECT TO authenticated USING (public.has_role(auth.uid(), ''admin''::public.app_role))'),
    ('withdrawals','Admins can update pending withdrawals','CREATE POLICY "Admins can update pending withdrawals" ON public.withdrawals FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), ''admin''::public.app_role) AND (status = ''pendente'')) WITH CHECK (public.has_role(auth.uid(), ''admin''::public.app_role))')
  ) AS v(tbl, name, ddl) LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename=p.tbl AND policyname=p.name) THEN
      EXECUTE p.ddl;
    END IF;
  END LOOP;
END $$;