CREATE OR REPLACE FUNCTION public.activate_free_plan_on_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF EXISTS (SELECT 1 FROM public.account_bans WHERE user_id=NEW.user_id) THEN RETURN NEW; END IF;
 INSERT INTO public.investments(user_id,user_email,plan_id,amount,status,confirmed_at)
 VALUES(NEW.user_id,NEW.email,'gratis-3',0,'ativo',clock_timestamp())
 ON CONFLICT (user_id) WHERE plan_id='gratis-3' DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.activate_free_plan_on_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER automatic_free_plan_after_profile AFTER INSERT ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.activate_free_plan_on_profile();