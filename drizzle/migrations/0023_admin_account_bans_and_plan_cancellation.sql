CREATE TABLE public.account_bans (user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id), banned_at timestamptz NOT NULL DEFAULT now(), banned_by uuid NOT NULL, reason text NOT NULL);
GRANT SELECT ON public.account_bans TO authenticated;
GRANT ALL ON public.account_bans TO service_role;
ALTER TABLE public.account_bans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin reads bans" ON public.account_bans FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
CREATE TABLE public.admin_account_actions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(user_id), investment_id uuid REFERENCES public.investments(id), action text NOT NULL CHECK(action IN ('ban','unban','cancel_plan')), reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 3 AND 300), performed_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.admin_account_actions TO authenticated;
GRANT ALL ON public.admin_account_actions TO service_role;
ALTER TABLE public.admin_account_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin reads action history" ON public.admin_account_actions FOR SELECT TO authenticated USING(public.has_role(auth.uid(),'admin'));
ALTER TABLE public.investments ADD COLUMN cancelled_at timestamptz, ADD COLUMN cancelled_by uuid, ADD COLUMN cancellation_reason text;
CREATE FUNCTION public.assert_account_access() RETURNS void LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN IF auth.uid() IS NULL OR EXISTS(SELECT 1 FROM public.account_bans WHERE user_id=auth.uid()) THEN RAISE EXCEPTION 'Conta bloqueada. Entre em contato com a administração.'; END IF; END $$;
REVOKE ALL ON FUNCTION public.assert_account_access() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.assert_account_access() TO authenticated,service_role;
CREATE FUNCTION public.account_access_allowed() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT auth.uid() IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.account_bans WHERE user_id=auth.uid()); $$;
REVOKE ALL ON FUNCTION public.account_access_allowed() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.account_access_allowed() TO authenticated,service_role;
DO $$ DECLARE _table text; BEGIN FOREACH _table IN ARRAY ARRAY['checkins','code_rewards','investment_earnings','investments','profiles','referral_spins','user_roles','withdrawal_receipts','withdrawals'] LOOP EXECUTE format('CREATE POLICY "Blocked accounts denied" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING(public.account_access_allowed()) WITH CHECK(public.account_access_allowed())',_table); END LOOP; END $$;
DO $$ DECLARE _fn record; _definition text; BEGIN FOR _fn IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('activate_free_plan','admin_customer_balances','admin_daily_code','attach_withdrawal_receipt','credit_daily_earning','daily_code_remaining','do_checkin','mark_withdrawals_seen','my_referral_stats','my_withdrawal_balance','paid_withdrawal_banner','paid_withdrawal_banner_with_time','redeem_daily_code','request_investment_redemption','request_withdrawal','set_referrer','spin_referral_roulette') LOOP _definition:=pg_get_functiondef(_fn.oid); _definition:=regexp_replace(_definition,'\mBEGIN\M','BEGIN PERFORM public.assert_account_access();','i'); EXECUTE _definition; END LOOP; END $$;
CREATE FUNCTION public.record_account_ban(_user_id uuid,_banned boolean,_reason text,_actor uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.has_role(_actor,'admin') OR public.has_role(_user_id,'admin') OR _user_id=_actor THEN RAISE EXCEPTION 'Não é permitido bloquear contas administrativas.'; END IF;
IF _reason IS NULL OR length(trim(_reason)) NOT BETWEEN 3 AND 300 THEN RAISE EXCEPTION 'Informe um motivo entre 3 e 300 caracteres.'; END IF;
PERFORM 1 FROM public.profiles WHERE user_id=_user_id FOR UPDATE; IF NOT FOUND THEN RAISE EXCEPTION 'Cliente não encontrado.'; END IF;
IF _banned THEN INSERT INTO public.account_bans(user_id,banned_by,reason) VALUES(_user_id,_actor,trim(_reason)) ON CONFLICT(user_id) DO NOTHING; ELSE DELETE FROM public.account_bans WHERE user_id=_user_id; END IF;
INSERT INTO public.admin_account_actions(user_id,action,reason,performed_by) VALUES(_user_id,CASE WHEN _banned THEN 'ban' ELSE 'unban' END,trim(_reason),_actor);
END $$;
REVOKE ALL ON FUNCTION public.record_account_ban(uuid,boolean,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_account_ban(uuid,boolean,text,uuid) TO service_role;
CREATE FUNCTION public.cancel_customer_plan(_investment_id uuid,_reason text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _inv public.investments; BEGIN
PERFORM public.assert_account_access();
IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
IF _reason IS NULL OR length(trim(_reason)) NOT BETWEEN 3 AND 300 THEN RAISE EXCEPTION 'Informe um motivo entre 3 e 300 caracteres.'; END IF;
SELECT * INTO _inv FROM public.investments WHERE id=_investment_id FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Plano não encontrado.'; END IF;
IF _inv.cancelled_at IS NOT NULL THEN RETURN; END IF;
IF _inv.status NOT IN ('ativo','pendente') THEN RAISE EXCEPTION 'Este plano não pode ser cancelado.'; END IF;
IF EXISTS(SELECT 1 FROM public.withdrawals WHERE investment_id=_inv.id AND status IN ('pendente','pago')) THEN RAISE EXCEPTION 'Este plano possui resgate solicitado ou pago. Revise o saque antes de cancelar.'; END IF;
UPDATE public.investments SET cancelled_at=clock_timestamp(),cancelled_by=auth.uid(),cancellation_reason=trim(_reason) WHERE id=_inv.id;
INSERT INTO public.admin_account_actions(user_id,investment_id,action,reason,performed_by) VALUES(_inv.user_id,_inv.id,'cancel_plan',trim(_reason),auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.cancel_customer_plan(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.cancel_customer_plan(uuid,text) TO authenticated;
CREATE FUNCTION public.guard_cancelled_investment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _cancelled timestamptz; BEGIN
IF TG_TABLE_NAME='investments' THEN
IF TG_OP='INSERT' AND (NEW.cancelled_at IS NOT NULL OR NEW.cancelled_by IS NOT NULL OR NEW.cancellation_reason IS NOT NULL) THEN RAISE EXCEPTION 'Cancelamento inválido.'; END IF;
IF TG_OP='UPDATE' THEN
IF OLD.cancelled_at IS NOT NULL AND (NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at OR NEW.cancelled_by IS DISTINCT FROM OLD.cancelled_by OR NEW.cancellation_reason IS DISTINCT FROM OLD.cancellation_reason OR NEW.status IS DISTINCT FROM OLD.status OR NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at) THEN RAISE EXCEPTION 'Plano cancelado: histórico preservado.'; END IF;
IF NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
END IF;
ELSE
IF NEW.investment_id IS NOT NULL THEN SELECT cancelled_at INTO _cancelled FROM public.investments WHERE id=NEW.investment_id FOR UPDATE; IF _cancelled IS NOT NULL THEN RAISE EXCEPTION 'Plano cancelado: novos rendimentos e resgates estão bloqueados.'; END IF; END IF;
END IF; RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.guard_cancelled_investment() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER guard_investment_cancellation BEFORE INSERT OR UPDATE ON public.investments FOR EACH ROW EXECUTE FUNCTION public.guard_cancelled_investment();
CREATE TRIGGER guard_cancelled_earning BEFORE INSERT ON public.investment_earnings FOR EACH ROW EXECUTE FUNCTION public.guard_cancelled_investment();
CREATE TRIGGER guard_cancelled_redemption BEFORE INSERT ON public.withdrawals FOR EACH ROW EXECUTE FUNCTION public.guard_cancelled_investment();