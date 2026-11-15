CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public
AS $$
 SELECT (_user_id = auth.uid() OR current_setting('role',true) = 'service_role'
 OR (current_setting('role',true) = 'none' AND session_user IN ('postgres','supabase_admin')))
 AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role);
$$;
REVOKE ALL ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
REVOKE UPDATE ON public.checkins FROM PUBLIC,anon,authenticated;
REVOKE UPDATE (id,user_id,user_email,amount,paid,paid_at,created_at) ON public.checkins FROM PUBLIC,anon,authenticated;
GRANT UPDATE (paid,paid_at) ON public.checkins TO authenticated;
ALTER POLICY "Admins update checkins" ON public.checkins TO authenticated
 USING (public.account_access_allowed() AND public.has_role(auth.uid(),'admin') AND user_id<>auth.uid() AND NOT paid)
 WITH CHECK (public.account_access_allowed() AND public.has_role(auth.uid(),'admin') AND user_id<>auth.uid() AND paid AND paid_at IS NOT NULL);