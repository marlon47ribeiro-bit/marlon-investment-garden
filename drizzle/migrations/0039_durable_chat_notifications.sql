CREATE TABLE public.community_notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.profiles(user_id),message_id uuid NOT NULL REFERENCES public.community_messages(id),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),read_at timestamptz,UNIQUE(user_id,message_id));
GRANT ALL ON public.community_notifications TO service_role;
REVOKE ALL ON public.community_notifications FROM PUBLIC,anon,authenticated;
ALTER TABLE public.community_notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX community_notifications_unread ON public.community_notifications(user_id,created_at DESC) WHERE read_at IS NULL;
CREATE FUNCTION public.create_community_notifications() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _recipient uuid; BEGIN
INSERT INTO public.community_notifications(user_id,message_id) SELECT p.user_id,NEW.id FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM public.account_bans b WHERE b.user_id=p.user_id);
FOR _recipient IN SELECT p.user_id FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM public.account_bans b WHERE b.user_id=p.user_id) LOOP PERFORM realtime.send('{}'::jsonb,'chat-notice','community-notices:'||_recipient::text,true); END LOOP;
RETURN NEW; END $$;
CREATE TRIGGER community_message_notifications AFTER INSERT ON public.community_messages FOR EACH ROW EXECUTE FUNCTION public.create_community_notifications();
CREATE FUNCTION public.list_community_notifications() RETURNS TABLE(id uuid,sender_code text,sent_at timestamptz) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.assert_account_access(); RETURN QUERY SELECT n.id,p.code,n.created_at FROM public.community_notifications n JOIN public.community_messages m ON m.id=n.message_id JOIN public.profiles p ON p.user_id=m.user_id WHERE n.user_id=auth.uid() AND n.read_at IS NULL AND m.hidden_at IS NULL ORDER BY n.created_at DESC LIMIT 100; END $$;
CREATE FUNCTION public.read_community_notifications() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.assert_account_access(); UPDATE public.community_notifications SET read_at=clock_timestamp() WHERE user_id=auth.uid() AND read_at IS NULL; END $$;
REVOKE ALL ON FUNCTION public.create_community_notifications(),public.list_community_notifications(),public.read_community_notifications() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_community_notifications(),public.read_community_notifications() TO authenticated,service_role;
CREATE POLICY "Own chat notification doorbells" ON realtime.messages FOR SELECT TO authenticated USING(public.account_access_allowed() AND realtime.topic()='community-notices:'||auth.uid()::text);