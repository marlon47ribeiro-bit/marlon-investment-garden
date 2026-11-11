CREATE OR REPLACE FUNCTION public.request_investment_redemption(_investment_id uuid, _pix_key text)
 RETURNS withdrawals LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _uid uuid:=auth.uid(); _inv public.investments; _release timestamptz; _fee numeric; _row public.withdrawals;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para resgatar.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_uid::text,0));
 IF NOT public.has_paid_plan(_uid) THEN RAISE EXCEPTION 'Para sacar, você precisa ter um plano pago e confirmado.'; END IF;
 IF _pix_key IS NULL OR char_length(trim(_pix_key)) NOT BETWEEN 3 AND 140 THEN RAISE EXCEPTION 'Informe uma chave Pix válida.'; END IF;
 SELECT * INTO _inv FROM public.investments WHERE id=_investment_id AND user_id=_uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Investimento não encontrado.'; END IF;
 IF _inv.status <> 'ativo' OR _inv.confirmed_at IS NULL OR _inv.amount <= 0 OR _inv.plan_id='gratis-3' THEN RAISE EXCEPTION 'Somente o valor aplicado de planos pagos e ativos pode ser resgatado.'; END IF;
 _release:=_inv.confirmed_at+make_interval(days=>public.investment_cycle_days(_inv.plan_id));
 IF now() < _release THEN RAISE EXCEPTION 'Resgate liberado somente em %',to_char(_release AT TIME ZONE 'America/Sao_Paulo','DD/MM/YYYY HH24:MI'); END IF;
 IF EXISTS(SELECT 1 FROM public.withdrawals WHERE investment_id=_inv.id AND status IN ('pendente','pago')) THEN RAISE EXCEPTION 'Este investimento já tem um resgate solicitado.'; END IF;
 _fee:=round(_inv.amount*0.10,2);
 INSERT INTO public.withdrawals(user_id,user_email,amount,fee,net_amount,pix_key,investment_id) VALUES(_uid,auth.jwt()->>'email',_inv.amount,_fee,_inv.amount-_fee,trim(_pix_key),_inv.id) RETURNING * INTO _row;
 RETURN _row;
END $function$;