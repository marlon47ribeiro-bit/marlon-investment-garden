REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.plan_expiry_reads FROM authenticated;
REVOKE ALL ON public.plan_expiry_reads FROM anon;
GRANT SELECT ON public.plan_expiry_reads TO authenticated;