-- Security fix: administrators cannot approve or pay their own financial records.
-- These RPCs centralize checks and replace direct RLS-dependent updates.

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
      confirmed_at = CASE WHEN _status = 'ativo' THEN clock_timestamp() ELSE NULL END
  WHERE id = _investment_id
  RETURNING * INTO _row;

  RETURN _row;
END $$;

REVOKE ALL ON FUNCTION public.admin_set_investment_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_investment_status(uuid, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_set_withdrawal_status(
  _withdrawal_id uuid,
  _status text,
  _reason text DEFAULT NULL
)
RETURNS public.withdrawals
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _admin_id uuid := auth.uid();
  _row public.withdrawals;
  _reason text := NULLIF(trim(_reason), '');
BEGIN
  IF _admin_id IS NULL OR NOT public.has_role(_admin_id, 'admin') THEN
    RAISE EXCEPTION 'Acesso negado.';
  END IF;
  IF _status NOT IN ('pago', 'recusado') THEN
    RAISE EXCEPTION 'Status inválido.';
  END IF;
  IF _reason IS NOT NULL AND char_length(_reason) > 300 THEN
    RAISE EXCEPTION 'O motivo deve ter no máximo 300 caracteres.';
  END IF;

  SELECT * INTO _row
  FROM public.withdrawals
  WHERE id = _withdrawal_id
  FOR UPDATE;

  IF NOT FOUND THEN RAISE EXCEPTION 'Saque não encontrado.'; END IF;
  IF _row.status <> 'pendente' THEN RAISE EXCEPTION 'Este saque já foi processado.'; END IF;
  IF _row.user_id = _admin_id THEN
    RAISE EXCEPTION 'Um administrador não pode aprovar ou recusar seu próprio saque.';
  END IF;

  UPDATE public.withdrawals
  SET status = _status,
      processed_at = clock_timestamp(),
      rejection_reason = CASE WHEN _status = 'recusado' THEN _reason ELSE NULL END,
      user_seen_at = NULL
  WHERE id = _withdrawal_id
  RETURNING * INTO _row;

  RETURN _row;
END $$;

REVOKE ALL ON FUNCTION public.admin_set_withdrawal_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_withdrawal_status(uuid, text, text) TO authenticated, service_role;

-- Remove broad direct UPDATE abilities for these tables. Application code should use RPCs.
REVOKE UPDATE ON public.investments FROM PUBLIC, anon, authenticated;
REVOKE UPDATE ON public.withdrawals FROM PUBLIC, anon, authenticated;

-- Close stale permissive policies that may remain in deployed databases.
DROP POLICY IF EXISTS "Admin update" ON public.investments;
DROP POLICY IF EXISTS "Admins can update pending withdrawals" ON public.withdrawals;

NOTIFY pgrst, 'reload schema';
