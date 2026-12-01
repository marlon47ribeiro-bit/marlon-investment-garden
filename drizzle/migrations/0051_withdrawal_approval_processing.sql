-- Add an explicit approval timestamp while keeping the existing pending status as a balance reservation.
ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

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
  IF _status NOT IN ('processando', 'pago', 'recusado') THEN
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
    RAISE EXCEPTION 'Um administrador não pode aprovar ou pagar o próprio saque.';
  END IF;

  IF _status = 'processando' THEN
    IF _row.approved_at IS NOT NULL THEN RAISE EXCEPTION 'Este saque já está em processamento.'; END IF;
    UPDATE public.withdrawals
    SET approved_at = clock_timestamp(), user_seen_at = NULL
    WHERE id = _withdrawal_id
    RETURNING * INTO _row;
  ELSIF _status = 'pago' THEN
    IF _row.approved_at IS NULL THEN RAISE EXCEPTION 'Aprove a solicitação antes de confirmar o pagamento.'; END IF;
    UPDATE public.withdrawals
    SET status = 'pago', processed_at = clock_timestamp(), rejection_reason = NULL, user_seen_at = NULL
    WHERE id = _withdrawal_id
    RETURNING * INTO _row;
  ELSE
    IF _row.approved_at IS NOT NULL THEN RAISE EXCEPTION 'Um saque aprovado não pode ser recusado nesta etapa.'; END IF;
    UPDATE public.withdrawals
    SET status = 'recusado', processed_at = clock_timestamp(), rejection_reason = _reason, user_seen_at = NULL
    WHERE id = _withdrawal_id
    RETURNING * INTO _row;
  END IF;

  RETURN _row;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_withdrawal_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_withdrawal_status(uuid, text, text) TO authenticated, service_role;
NOTIFY pgrst, 'reload schema';
