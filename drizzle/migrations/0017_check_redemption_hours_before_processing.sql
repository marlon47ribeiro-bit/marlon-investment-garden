DO $$
DECLARE definition text;
BEGIN
 definition := pg_get_functiondef('public.request_investment_redemption(uuid,text)'::regprocedure);
 definition := replace(definition, 'BEGIN', E'BEGIN\n IF NOT public.withdrawal_window_open(clock_timestamp()) THEN RAISE EXCEPTION ''Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de Brasília).''; END IF;');
 EXECUTE definition;
 definition := pg_get_functiondef('public.request_withdrawal(numeric,text)'::regprocedure);
 definition := replace(definition, 'horário de São Paulo', 'horário de Brasília');
 EXECUTE definition;
END $$;