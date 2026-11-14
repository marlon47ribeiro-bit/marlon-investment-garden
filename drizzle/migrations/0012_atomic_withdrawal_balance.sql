CREATE OR REPLACE FUNCTION public.my_withdrawal_balance()
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _balance numeric;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 SELECT
 coalesce((SELECT sum(amount) FROM public.checkins WHERE user_id=_uid AND NOT paid),0)
 + coalesce((SELECT sum(amount) FROM public.code_rewards WHERE user_id=_uid),0)
 + coalesce((SELECT sum(amount) FROM public.referral_spins WHERE user_id=_uid AND spun_at IS NOT NULL),0)
 + coalesce((SELECT sum(e.amount) FROM public.investment_earnings e JOIN public.investments i ON i.id=e.investment_id WHERE e.user_id=_uid AND i.user_id=_uid AND now() >= i.confirmed_at + make_interval(days=>public.investment_cycle_days(i.plan_id))),0)
 - coalesce((SELECT sum(amount) FROM public.withdrawals WHERE user_id=_uid AND investment_id IS NULL AND status IN ('pendente','pago')),0)
 INTO _balance;
 RETURN round(_balance,2);
END $$;
REVOKE ALL ON FUNCTION public.my_withdrawal_balance() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_withdrawal_balance() TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.request_withdrawal(_amount numeric,_pix_key text) RETURNS public.withdrawals LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _agora timestamp:=now() AT TIME ZONE 'America/Sao_Paulo'; _balance numeric; _fee numeric; _row public.withdrawals;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para solicitar um saque.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF NOT public.has_paid_plan(_uid) THEN RAISE EXCEPTION 'Para sacar, você precisa ter um plano pago e confirmado. O plano grátis não libera saques.'; END IF;
 IF extract(isodow FROM _agora) NOT BETWEEN 1 AND 5 OR _agora::time < time '10:00' OR _agora::time >= time '17:00' THEN RAISE EXCEPTION 'Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de São Paulo).'; END IF;
 IF _amount IS NULL OR _amount < 10 OR _amount > 1000000 OR round(_amount,2) <> _amount THEN RAISE EXCEPTION 'Informe um saque de pelo menos R$ 10,00, com até duas casas decimais.'; END IF;
 IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Informe uma chave Pix válida.'; END IF;
 _balance:=public.my_withdrawal_balance();
 IF _balance < _amount THEN RAISE EXCEPTION 'Saldo disponível insuficiente para este saque.'; END IF;
 _fee:=round(_amount*0.10,2);
 INSERT INTO public.withdrawals(user_id,user_email,amount,fee,net_amount,pix_key) VALUES(_uid,auth.jwt()->>'email',_amount,_fee,_amount-_fee,trim(_pix_key)) RETURNING * INTO _row;
 RETURN _row;
END $$;