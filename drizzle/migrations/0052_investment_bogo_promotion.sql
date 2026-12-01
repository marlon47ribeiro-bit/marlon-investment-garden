-- Limited-time paid-plan promotion: payment confirmed by an administrator through Dec 15, 2026
-- grants one active matching plan atomically with the paid application.
ALTER TABLE public.investments
  ADD COLUMN IF NOT EXISTS promo_bonus_for uuid REFERENCES public.investments(id);

CREATE UNIQUE INDEX IF NOT EXISTS investments_promo_bonus_for_uidx
  ON public.investments (promo_bonus_for)
  WHERE promo_bonus_for IS NOT NULL;

CREATE OR REPLACE FUNCTION public.admin_set_investment_status(
  _investment_id uuid,
  _status text
)
RETURNS public.investments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _admin_id uuid := auth.uid();
  _row public.investments;
  _confirmed_at timestamptz := clock_timestamp();
BEGIN
  IF _admin_id IS NULL OR NOT public.has_role(_admin_id, 'admin') THEN
    RAISE EXCEPTION 'Acesso negado.';
  END IF;
  IF _status NOT IN ('ativo', 'recusado') THEN
    RAISE EXCEPTION 'Status inválido.';
  END IF;

  SELECT * INTO _row
  FROM public.investments
  WHERE id = _investment_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Investimento não encontrado.'; END IF;
  IF _row.status <> 'pendente' THEN RAISE EXCEPTION 'Este investimento já foi processado.'; END IF;
  IF _row.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Este investimento foi cancelado.'; END IF;
  IF _row.user_id = _admin_id THEN
    RAISE EXCEPTION 'Um administrador não pode aprovar ou recusar seu próprio investimento.';
  END IF;

  UPDATE public.investments
  SET status = _status,
      confirmed_at = CASE WHEN _status = 'ativo' THEN _confirmed_at ELSE NULL END
  WHERE id = _investment_id
  RETURNING * INTO _row;

  IF _status = 'ativo'
     AND (_confirmed_at AT TIME ZONE 'America/Sao_Paulo')::date <= date '2026-12-15'
     AND _row.plan_id <> 'gratis-3'
     AND _row.amount > 0 THEN
    INSERT INTO public.investments (
      user_id, user_email, plan_id, amount, status, confirmed_at, promo_bonus_for
    )
    VALUES (
      _row.user_id, _row.user_email, _row.plan_id, _row.amount, 'ativo', _confirmed_at, _row.id
    )
    ON CONFLICT (promo_bonus_for) WHERE promo_bonus_for IS NOT NULL DO NOTHING;
  END IF;

  RETURN _row;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_investment_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_investment_status(uuid, text) TO authenticated, service_role;

-- Keep gifted plans out of public/admin deposit totals and confirmed-purchase banners.
CREATE OR REPLACE FUNCTION public.confirmed_investment_banner()
RETURNS TABLE(client_code text, amount numeric)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
  RETURN QUERY
    SELECT p.code, i.amount
    FROM public.investments i
    JOIN public.profiles p ON p.user_id = i.user_id
    WHERE (i.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
      AND i.status = 'ativo' AND i.confirmed_at IS NOT NULL AND i.amount > 0
      AND i.plan_id <> 'gratis-3' AND i.cancelled_at IS NULL AND i.promo_bonus_for IS NULL
    ORDER BY i.confirmed_at DESC, i.id DESC LIMIT 20;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirmed_investment_banner_with_time()
RETURNS TABLE(client_code text, amount numeric, invested_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
  RETURN QUERY
    SELECT p.code, i.amount, i.created_at
    FROM public.investments i
    JOIN public.profiles p ON p.user_id = i.user_id
    WHERE (i.user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
      AND i.status = 'ativo' AND i.confirmed_at IS NOT NULL AND i.amount > 0
      AND i.plan_id <> 'gratis-3' AND i.cancelled_at IS NULL AND i.promo_bonus_for IS NULL
    ORDER BY i.confirmed_at DESC, i.id DESC LIMIT 20;
END;
$$;

CREATE OR REPLACE FUNCTION public.collective_activity_banner()
RETURNS TABLE(category text, week_start date, amount_floor numeric, customers_floor integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public
AS $$
BEGIN
  PERFORM public.assert_account_access();
  RETURN QUERY
  WITH cutoff AS (
    SELECT date_trunc('week', now() AT TIME ZONE 'America/Sao_Paulo') AS end_week
  ), entries AS (
    SELECT 'investments'::text AS category,
           date_trunc('week', i.confirmed_at AT TIME ZONE 'America/Sao_Paulo')::date AS week_start,
           i.user_id, i.amount AS amount
    FROM public.investments i CROSS JOIN cutoff c
    WHERE i.status = 'ativo' AND i.confirmed_at IS NOT NULL AND i.amount > 0
      AND i.plan_id <> 'gratis-3' AND i.cancelled_at IS NULL AND i.promo_bonus_for IS NULL
      AND i.confirmed_at AT TIME ZONE 'America/Sao_Paulo' >= c.end_week - interval '4 weeks'
      AND i.confirmed_at AT TIME ZONE 'America/Sao_Paulo' < c.end_week
    UNION ALL
    SELECT 'withdrawals'::text,
           date_trunc('week', w.processed_at AT TIME ZONE 'America/Sao_Paulo')::date,
           w.user_id, w.net_amount
    FROM public.withdrawals w CROSS JOIN cutoff c
    WHERE w.status = 'pago' AND w.net_amount > 0
      AND w.processed_at AT TIME ZONE 'America/Sao_Paulo' >= c.end_week - interval '4 weeks'
      AND w.processed_at AT TIME ZONE 'America/Sao_Paulo' < c.end_week
  ), customer_totals AS (
    SELECT e.category, e.week_start, e.user_id, sum(e.amount) AS total
    FROM entries e GROUP BY e.category, e.week_start, e.user_id
  )
  SELECT t.category, t.week_start, floor(sum(t.total) / 100) * 100,
         (floor(count(*)::numeric / 5) * 5)::integer
  FROM customer_totals t
  GROUP BY t.category, t.week_start
  HAVING count(*) >= 5 AND max(t.total) < sum(t.total) * 0.5
  ORDER BY t.week_start DESC, t.category;
END;
$$;

REVOKE ALL ON FUNCTION public.confirmed_investment_banner(), public.confirmed_investment_banner_with_time(), public.collective_activity_banner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.confirmed_investment_banner(), public.confirmed_investment_banner_with_time(), public.collective_activity_banner() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.notify_confirmed_investment_banner()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _recipient uuid;
BEGIN
  IF NEW.promo_bonus_for IS NULL AND NEW.amount > 0 AND NEW.plan_id <> 'gratis-3' AND (
    (NEW.status = 'ativo' AND NEW.confirmed_at IS NOT NULL AND NEW.cancelled_at IS NULL AND
      (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status OR OLD.confirmed_at IS DISTINCT FROM NEW.confirmed_at))
    OR (TG_OP = 'UPDATE' AND OLD.cancelled_at IS DISTINCT FROM NEW.cancelled_at AND NEW.confirmed_at IS NOT NULL)
  ) THEN
    FOR _recipient IN SELECT p.user_id FROM public.profiles p
      WHERE NOT EXISTS (SELECT 1 FROM public.account_bans b WHERE b.user_id = p.user_id)
    LOOP
      PERFORM realtime.send('{}'::jsonb, 'confirmed-investment', 'confirmed-investments:' || _recipient::text, true);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

NOTIFY pgrst, 'reload schema';
