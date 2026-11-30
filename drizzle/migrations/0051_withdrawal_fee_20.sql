-- Update existing withdrawal RPC definitions without changing their validation,
-- locking, eligibility checks, or grants. Both requests and investment redemptions
-- must use the same 20% fee.
DO $$
DECLARE
  _signature regprocedure;
  _definition text;
  _updated_definition text;
  _matches integer;
BEGIN
  FOREACH _signature IN ARRAY ARRAY[
    'public.request_withdrawal(numeric,text)'::regprocedure,
    'public.request_investment_redemption(uuid,text)'::regprocedure
  ] LOOP
    _definition := pg_get_functiondef(_signature);
    _matches := (length(_definition) - length(replace(_definition, '0.14', ''))) / length('0.14');

    IF _matches <> 1 THEN
      RAISE EXCEPTION 'Esperada exatamente uma taxa de 14%% em %, encontrado: %', _signature, _matches;
    END IF;

    _updated_definition := replace(_definition, '0.14', '0.20');
    EXECUTE _updated_definition;
  END LOOP;
END;
$$;

NOTIFY pgrst, 'reload schema';
