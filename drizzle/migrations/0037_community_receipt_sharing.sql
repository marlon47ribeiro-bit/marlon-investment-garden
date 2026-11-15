ALTER TABLE public.community_messages ADD COLUMN receipt_path text;
CREATE UNIQUE INDEX community_receipt_path_unique ON public.community_messages(receipt_path) WHERE receipt_path IS NOT NULL;
CREATE FUNCTION public.list_community_messages_with_receipts() RETURNS TABLE(id uuid,sender_code text,body text,sent_at timestamptz,mine boolean,receipt_path text) LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN
PERFORM public.assert_account_access();
RETURN QUERY SELECT m.id,p.code,m.body,m.created_at,m.user_id=auth.uid(),m.receipt_path FROM public.community_messages m JOIN public.profiles p ON p.user_id=m.user_id WHERE m.hidden_at IS NULL ORDER BY m.created_at DESC,m.id DESC LIMIT 100;
END $$;
CREATE FUNCTION public.send_community_receipt(_path text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE _id uuid; BEGIN
PERFORM public.assert_account_access();
IF _path IS NULL OR _path !~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}\.png$') OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='community-receipts' AND name=_path) THEN RAISE EXCEPTION 'Comprovante inválido ou de outra conta.'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended('chat:'||auth.uid()::text,0));
IF EXISTS(SELECT 1 FROM public.community_messages WHERE user_id=auth.uid() AND created_at>clock_timestamp()-interval '3 seconds') THEN RAISE EXCEPTION 'Aguarde 3 segundos entre mensagens.'; END IF;
INSERT INTO public.community_messages(user_id,body,receipt_path) VALUES(auth.uid(),'Comprovante de saque compartilhado',_path) RETURNING id INTO _id;
RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.list_community_messages_with_receipts(),public.send_community_receipt(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.list_community_messages_with_receipts(),public.send_community_receipt(text) TO authenticated,service_role;
CREATE FUNCTION public.can_read_community_receipt(_path text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.account_access_allowed() AND EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid()) AND EXISTS(SELECT 1 FROM public.community_messages WHERE receipt_path=_path AND hidden_at IS NULL) $$;
REVOKE ALL ON FUNCTION public.can_read_community_receipt(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_read_community_receipt(text) TO authenticated,service_role;
CREATE POLICY "Upload own community receipt" ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='community-receipts' AND public.account_access_allowed() AND EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid()) AND name ~ ('^'||auth.uid()::text||'/[0-9a-f-]{36}\.png$'));
CREATE POLICY "Read visible community receipt" ON storage.objects FOR SELECT TO authenticated USING(bucket_id='community-receipts' AND public.can_read_community_receipt(name));