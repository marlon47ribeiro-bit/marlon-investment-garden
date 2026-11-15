CREATE TABLE public.community_messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.profiles(user_id),body text NOT NULL CHECK(char_length(body) BETWEEN 1 AND 1000),created_at timestamptz NOT NULL DEFAULT clock_timestamp(),hidden_at timestamptz);
GRANT ALL ON public.community_messages TO service_role;
REVOKE ALL ON public.community_messages FROM PUBLIC,anon,authenticated;
ALTER TABLE public.community_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX community_messages_recent ON public.community_messages(created_at DESC,id DESC) WHERE hidden_at IS NULL;
CREATE INDEX community_messages_owner ON public.community_messages(user_id,created_at DESC);
CREATE FUNCTION public.list_community_messages() RETURNS TABLE(id uuid,sender_code text,body text,sent_at timestamptz,mine boolean) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
PERFORM public.assert_account_access();
RETURN QUERY SELECT m.id,p.code,m.body,m.created_at,m.user_id=auth.uid() FROM public.community_messages m JOIN public.profiles p ON p.user_id=m.user_id WHERE m.hidden_at IS NULL ORDER BY m.created_at DESC,m.id DESC LIMIT 100;
END $$;
CREATE FUNCTION public.send_community_message(_body text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _id uuid; BEGIN
PERFORM public.assert_account_access();
IF _body IS NULL OR char_length(trim(_body)) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'Escreva uma mensagem de até 1.000 caracteres.'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('chat:'||auth.uid()::text,0));
IF EXISTS(SELECT 1 FROM public.community_messages WHERE user_id=auth.uid() AND created_at>clock_timestamp()-interval '3 seconds') THEN RAISE EXCEPTION 'Aguarde 3 segundos entre mensagens.'; END IF;
INSERT INTO public.community_messages(user_id,body) VALUES(auth.uid(),trim(_body)) RETURNING id INTO _id;
RETURN _id;
END $$;
CREATE FUNCTION public.hide_community_message(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
PERFORM public.assert_account_access();
IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
UPDATE public.community_messages SET hidden_at=clock_timestamp() WHERE id=_id AND hidden_at IS NULL;
END $$;
CREATE FUNCTION public.notify_community_chat() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _recipient uuid; BEGIN
FOR _recipient IN SELECT p.user_id FROM public.profiles p WHERE NOT EXISTS(SELECT 1 FROM public.account_bans b WHERE b.user_id=p.user_id) LOOP
PERFORM realtime.send('{}'::jsonb,'chat-changed','community-chat:'||_recipient::text,true);
END LOOP; RETURN NULL;
END $$;
CREATE TRIGGER community_chat_doorbell AFTER INSERT OR UPDATE ON public.community_messages FOR EACH STATEMENT EXECUTE FUNCTION public.notify_community_chat();
CREATE POLICY "Own community chat doorbell" ON realtime.messages FOR SELECT TO authenticated USING(public.account_access_allowed() AND realtime.topic()='community-chat:'||auth.uid()::text);
REVOKE ALL ON FUNCTION public.list_community_messages(),public.send_community_message(text),public.hide_community_message(uuid),public.notify_community_chat() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_community_messages(),public.send_community_message(text),public.hide_community_message(uuid) TO authenticated,service_role;