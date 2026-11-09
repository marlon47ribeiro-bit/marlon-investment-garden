ALTER TABLE public.withdrawals ADD COLUMN IF NOT EXISTS investment_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS withdrawals_one_active_redemption ON public.withdrawals (investment_id) WHERE investment_id IS NOT NULL AND status IN ('pendente','pago');

CREATE OR REPLACE FUNCTION public.investment_cycle_days(_plan_id text)
 RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT CASE _plan_id WHEN 'ciclo-7' THEN 7 WHEN 'ciclo-15' THEN 15 WHEN 'ciclo-30' THEN 30 ELSE 0 END $$;

CREATE OR REPLACE FUNCTION public.request_investment_redemption(_investment_id uuid, _pix_key text)
 RETURNS withdrawals LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  _uid uuid := auth.uid();
  _inv public.investments;
  _libera timestamptz;
  _row public.withdrawals;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para resgatar.'; END IF;
  IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN
    RAISE EXCEPTION 'Informe uma chave Pix válida.';
  END IF;
  SELECT * INTO _inv FROM public.investments WHERE id = _investment_id AND user_id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Investimento não encontrado.'; END IF;
  IF _inv.status <> 'ativo' OR _inv.confirmed_at IS NULL THEN RAISE EXCEPTION 'Só investimentos ativos podem ser resgatados.'; END IF;
  _libera := _inv.confirmed_at + make_interval(days => public.investment_cycle_days(_inv.plan_id));
  IF now() < _libera THEN
    RAISE EXCEPTION 'Resgate liberado somente em %', to_char(_libera AT TIME ZONE 'America/Sao_Paulo', 'DD/MM/YYYY HH24:MI');
  END IF;
  IF EXISTS (SELECT 1 FROM public.withdrawals WHERE investment_id = _inv.id AND status IN ('pendente','pago')) THEN
    RAISE EXCEPTION 'Este investimento já tem um resgate solicitado.';
  END IF;
  INSERT INTO public.withdrawals (user_id, user_email, amount, fee, net_amount, pix_key, investment_id)
  VALUES (_uid, nullif(auth.jwt() ->> 'email', ''), _inv.amount, 0, _inv.amount, trim(_pix_key), _inv.id)
  RETURNING * INTO _row;
  RETURN _row;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.request_investment_redemption(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_investment_redemption(uuid, text) TO authenticated, service_role;

-- Bonus balance must ignore investment redemptions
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
  FROM public.checkins c WHERE c.user_id = _user_id AND c.paid = false;
  SELECT coalesce(sum(w.amount), 0) INTO _reservado
  FROM public.withdrawals w
  WHERE w.user_id = _user_id AND w.status IN ('pendente', 'pago') AND w.investment_id IS NULL;
  IF _bonus - _reservado < _amount THEN
    RAISE EXCEPTION 'Saldo disponível insuficiente para este saque.';
  END IF;
  _fee := round(_amount * 0.10, 2);
  INSERT INTO public.withdrawals (user_id, user_email, amount, fee, net_amount, pix_key)
  VALUES (_user_id, nullif(auth.jwt() ->> 'email', ''), _amount, _fee, _amount - _fee, trim(_pix_key))
  RETURNING * INTO _saque;
  RETURN _saque;
END;
$function$;