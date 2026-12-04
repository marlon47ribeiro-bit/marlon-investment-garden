-- Recreate the holiday-message RPC with the exact argument names expected by
-- src/lib/holiday-messages.functions.ts. Dropping first also repairs databases
-- where the same PostgreSQL signature exists with stale/different argument names.
DROP FUNCTION IF EXISTS public.set_holiday_messages(text, text, boolean, boolean);

CREATE FUNCTION public.set_holiday_messages(
  _christmas_message text,
  _new_year_message text,
  _christmas_enabled boolean,
  _new_year_enabled boolean
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.assert_account_access();
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Acesso restrito ao administrador.';
  END IF;

  IF _christmas_message IS NULL OR length(trim(_christmas_message)) NOT BETWEEN 1 AND 1000
    OR _new_year_message IS NULL OR length(trim(_new_year_message)) NOT BETWEEN 1 AND 1000
    OR _christmas_enabled IS NULL OR _new_year_enabled IS NULL THEN
    RAISE EXCEPTION 'Informe as duas mensagens (até 1.000 caracteres) e o estado de publicação.';
  END IF;

  INSERT INTO public.platform_settings(key, value, updated_at) VALUES
    ('holiday_christmas_message', trim(_christmas_message), clock_timestamp()),
    ('holiday_christmas_enabled', _christmas_enabled::text, clock_timestamp()),
    ('holiday_new_year_message', trim(_new_year_message), clock_timestamp()),
    ('holiday_new_year_enabled', _new_year_enabled::text, clock_timestamp())
  ON CONFLICT (key) DO UPDATE
    SET value = EXCLUDED.value, updated_at = EXCLUDED.updated_at;

  RETURN public.holiday_messages_admin();
END $$;

REVOKE ALL ON FUNCTION public.set_holiday_messages(text, text, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_holiday_messages(text, text, boolean, boolean) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
