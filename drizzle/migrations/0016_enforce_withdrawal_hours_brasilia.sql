CREATE OR REPLACE FUNCTION public.withdrawal_window_open(_at timestamptz)
RETURNS boolean LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public AS $$
 SELECT extract(isodow FROM _at AT TIME ZONE 'America/Sao_Paulo') BETWEEN 1 AND 5
 AND (_at AT TIME ZONE 'America/Sao_Paulo')::time >= time '10:00'
 AND (_at AT TIME ZONE 'America/Sao_Paulo')::time < time '17:00';
$$;
REVOKE ALL ON FUNCTION public.withdrawal_window_open(timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.withdrawal_window_open(timestamptz) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.enforce_withdrawal_window()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NOT public.withdrawal_window_open(clock_timestamp()) THEN
 RAISE EXCEPTION 'Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de Brasília).';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.enforce_withdrawal_window() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER enforce_withdrawal_window BEFORE INSERT ON public.withdrawals
FOR EACH ROW EXECUTE FUNCTION public.enforce_withdrawal_window();