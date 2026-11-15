REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.earning_adjustments FROM authenticated, anon;
REVOKE SELECT ON public.earning_adjustments FROM anon;