CREATE OR REPLACE FUNCTION public.withdrawal_window_open(_at timestamptz) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT CASE WHEN (_at AT TIME ZONE 'America/Sao_Paulo')::date = date '2026-11-15'
 THEN (_at AT TIME ZONE 'America/Sao_Paulo')::time >= time '08:30' AND (_at AT TIME ZONE 'America/Sao_Paulo')::time < time '10:30'
 ELSE extract(isodow FROM _at AT TIME ZONE 'America/Sao_Paulo') BETWEEN 1 AND 5 AND (_at AT TIME ZONE 'America/Sao_Paulo')::time >= time '10:00' AND (_at AT TIME ZONE 'America/Sao_Paulo')::time < time '17:00' END;
$$;
DO $$ DECLARE _fn record; BEGIN
 FOR _fn IN SELECT oid FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('request_withdrawal','request_investment_redemption','enforce_withdrawal_window') LOOP
 EXECUTE replace(pg_get_functiondef(_fn.oid),'até antes das 09:30','até antes das 10:30');
 END LOOP;
END $$;