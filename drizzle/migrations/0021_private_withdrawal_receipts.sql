CREATE TABLE public.withdrawal_receipts (withdrawal_id uuid PRIMARY KEY REFERENCES public.withdrawals(id), file_path text NOT NULL UNIQUE, uploaded_by uuid NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.withdrawal_receipts TO authenticated;
GRANT ALL ON public.withdrawal_receipts TO service_role;
ALTER TABLE public.withdrawal_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Receipt owner or admin read" ON public.withdrawal_receipts FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.withdrawals w WHERE w.id=withdrawal_id AND w.user_id=auth.uid() AND w.status='pago'));
CREATE POLICY "Admin upload paid receipts" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='withdrawal-receipts' AND public.has_role(auth.uid(),'admin') AND EXISTS(SELECT 1 FROM public.withdrawals w WHERE w.id::text=(storage.foldername(name))[1] AND w.status='pago') AND lower(storage.extension(name))='pdf');
CREATE POLICY "Read own payment receipt" ON storage.objects FOR SELECT TO authenticated USING (bucket_id='withdrawal-receipts' AND (public.has_role(auth.uid(),'admin') OR EXISTS(SELECT 1 FROM public.withdrawal_receipts r JOIN public.withdrawals w ON w.id=r.withdrawal_id WHERE r.file_path=name AND w.user_id=auth.uid() AND w.status='pago')));
CREATE OR REPLACE FUNCTION public.attach_withdrawal_receipt(_withdrawal_id uuid,_file_path text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Acesso negado.'; END IF;
 PERFORM 1 FROM public.withdrawals WHERE id=_withdrawal_id AND status='pago' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Anexe o comprovante somente após marcar o saque como pago.'; END IF;
 IF split_part(_file_path,'/',1) <> _withdrawal_id::text OR _file_path NOT LIKE '%.pdf' OR NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='withdrawal-receipts' AND name=_file_path) THEN RAISE EXCEPTION 'Comprovante inválido.'; END IF;
 INSERT INTO public.withdrawal_receipts(withdrawal_id,file_path,uploaded_by) VALUES(_withdrawal_id,_file_path,auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.attach_withdrawal_receipt(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.attach_withdrawal_receipt(uuid,text) TO authenticated,service_role;