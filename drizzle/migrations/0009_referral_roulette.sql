CREATE TABLE public.referral_spins (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 referred_user_id uuid NOT NULL UNIQUE,
 investment_id uuid NOT NULL REFERENCES public.investments(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 spun_at timestamptz,
 amount numeric(10,2),
 CONSTRAINT referral_spin_distinct_users CHECK (user_id <> referred_user_id),
 CONSTRAINT referral_spin_prize CHECK ((spun_at IS NULL AND amount IS NULL) OR (spun_at IS NOT NULL AND amount BETWEEN 0.50 AND 6.00))
);
GRANT SELECT ON public.referral_spins TO authenticated;
GRANT ALL ON public.referral_spins TO service_role;
ALTER TABLE public.referral_spins ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own or admin spins read" ON public.referral_spins FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE INDEX referral_spins_user ON public.referral_spins(user_id,created_at);
CREATE OR REPLACE FUNCTION public.award_referral_spin(_referred uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 INSERT INTO public.referral_spins(user_id,referred_user_id,investment_id)
 SELECT p.referred_by,p.user_id,i.id FROM public.profiles p
 JOIN LATERAL (SELECT id FROM public.investments WHERE user_id=p.user_id AND status='ativo' AND confirmed_at IS NOT NULL AND amount>0 AND plan_id <> 'gratis-3' ORDER BY confirmed_at,id LIMIT 1) i ON true
 WHERE p.user_id=_referred AND p.referred_by IS NOT NULL AND p.referred_by<>p.user_id
 ON CONFLICT(referred_user_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION public.award_referral_spin(uuid) FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.on_referral_spin_eligibility() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.award_referral_spin(NEW.user_id);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.on_referral_spin_eligibility() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER referral_spin_investment AFTER INSERT OR UPDATE OF status,confirmed_at ON public.investments FOR EACH ROW EXECUTE FUNCTION public.on_referral_spin_eligibility();
CREATE TRIGGER referral_spin_profile AFTER INSERT OR UPDATE OF referred_by ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.on_referral_spin_eligibility();
INSERT INTO public.referral_spins(user_id,referred_user_id,investment_id)
 SELECT p.referred_by,p.user_id,i.id FROM public.profiles p
 JOIN LATERAL (SELECT id FROM public.investments WHERE user_id=p.user_id AND status='ativo' AND confirmed_at IS NOT NULL AND amount>0 AND plan_id<>'gratis-3' ORDER BY confirmed_at,id LIMIT 1) i ON true
 WHERE p.referred_by IS NOT NULL AND p.referred_by<>p.user_id ON CONFLICT(referred_user_id) DO NOTHING;
CREATE OR REPLACE FUNCTION public.spin_referral_roulette(_spin_id uuid) RETURNS public.referral_spins LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE _uid uuid:=auth.uid(); _row public.referral_spins; _cents integer;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para girar.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 SELECT * INTO _row FROM public.referral_spins WHERE id=_spin_id AND user_id=_uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Você não tem este giro disponível.'; END IF;
 IF _row.spun_at IS NOT NULL THEN RETURN _row; END IF;
 _cents:=50+floor(random()*551)::integer;
 UPDATE public.referral_spins SET amount=_cents::numeric/100,spun_at=now() WHERE id=_row.id RETURNING * INTO _row;
 RETURN _row;
END $$;
REVOKE ALL ON FUNCTION public.spin_referral_roulette(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.spin_referral_roulette(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.request_withdrawal(_amount numeric, _pix_key text)
 RETURNS withdrawals LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _uid uuid:=auth.uid(); _agora timestamp:=now() AT TIME ZONE 'America/Sao_Paulo'; _balance numeric; _reserved numeric; _fee numeric; _row public.withdrawals;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para solicitar um saque.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF NOT public.has_paid_plan(_uid) THEN RAISE EXCEPTION 'Para sacar, você precisa ter um plano pago e confirmado. O plano grátis não libera saques.'; END IF;
 IF extract(isodow FROM _agora) NOT BETWEEN 1 AND 5 OR _agora::time < time '10:00' OR _agora::time >= time '17:00' THEN RAISE EXCEPTION 'Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de São Paulo).'; END IF;
 IF _amount IS NULL OR _amount < 10 OR _amount > 1000000 OR round(_amount,2) <> _amount THEN RAISE EXCEPTION 'Informe um saque de pelo menos R$ 10,00, com até duas casas decimais.'; END IF;
 IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Informe uma chave Pix válida.'; END IF;
 SELECT coalesce(sum(amount),0) INTO _balance FROM public.checkins WHERE user_id=_uid AND NOT paid;
 SELECT _balance+coalesce(sum(amount),0) INTO _balance FROM public.code_rewards WHERE user_id=_uid;
 SELECT _balance+coalesce(sum(amount),0) INTO _balance FROM public.referral_spins WHERE user_id=_uid AND spun_at IS NOT NULL;
 SELECT _balance+coalesce(sum(e.amount),0) INTO _balance FROM public.investment_earnings e JOIN public.investments i ON i.id=e.investment_id WHERE e.user_id=_uid AND now() >= i.confirmed_at + make_interval(days=>public.investment_cycle_days(i.plan_id));
 SELECT coalesce(sum(amount),0) INTO _reserved FROM public.withdrawals WHERE user_id=_uid AND investment_id IS NULL AND status IN ('pendente','pago');
 IF _balance-_reserved < _amount THEN RAISE EXCEPTION 'Saldo disponível insuficiente para este saque.'; END IF;
 _fee:=round(_amount*0.10,2);
 INSERT INTO public.withdrawals(user_id,user_email,amount,fee,net_amount,pix_key) VALUES(_uid,auth.jwt()->>'email',_amount,_fee,_amount-_fee,trim(_pix_key)) RETURNING * INTO _row;
 RETURN _row;
END $$;