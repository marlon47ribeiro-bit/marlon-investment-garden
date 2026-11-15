DO $migration$
DECLARE _oid oid; _definition text; _old text := 'IF extract(isodow FROM _agora) NOT BETWEEN 1 AND 5 OR _agora::time < time ''10:00'' OR _agora::time >= time ''17:00'' THEN';
BEGIN
 _oid := 'public.request_withdrawal(numeric,text)'::regprocedure;
 _definition := pg_get_functiondef(_oid);
 IF position(_old IN _definition) > 0 THEN
  _definition := replace(_definition, _old, 'IF NOT public.withdrawal_window_open(clock_timestamp()) THEN');
  EXECUTE _definition;
 ELSIF position('IF NOT public.withdrawal_window_open(clock_timestamp()) THEN' IN _definition) = 0 THEN
  RAISE EXCEPTION 'Unexpected withdrawal time guard; refusing to change financial logic.';
 END IF;
END;
$migration$;