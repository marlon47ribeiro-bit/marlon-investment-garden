-- Retain existing explicitly authorized role rows; future signups and email changes never grant administrator access.
DROP TRIGGER IF EXISTS on_auth_user_admin_email ON auth.users;
CREATE OR REPLACE FUNCTION public.grant_admin_by_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.grant_admin_by_email() FROM PUBLIC, anon, authenticated;
COMMENT ON FUNCTION public.grant_admin_by_email() IS 'DEPRECATED: automatic email-based administrator assignment is disabled. Administrator roles require trusted explicit provisioning in public.user_roles.';