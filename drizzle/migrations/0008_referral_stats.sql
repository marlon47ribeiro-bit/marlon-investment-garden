CREATE OR REPLACE FUNCTION public.my_referral_stats()
RETURNS TABLE(cadastrados integer, ativados integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int,
         count(*) FILTER (WHERE public.has_paid_plan(p.user_id))::int
  FROM public.profiles p
  WHERE p.referred_by = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.my_referral_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.my_referral_stats() TO authenticated, service_role;