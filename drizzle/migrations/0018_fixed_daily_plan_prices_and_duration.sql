ALTER POLICY "Insert own pending" ON public.investments WITH CHECK (auth.uid()=user_id AND status='pendente' AND confirmed_at IS NULL AND ((plan_id='ciclo-7' AND amount=30) OR (plan_id='ciclo-15' AND amount=50) OR (plan_id='ciclo-30' AND amount=150) OR (plan_id='pos-fixado' AND amount=100) OR (plan_id='prazo-fixo' AND amount=250) OR (plan_id='imobiliario' AND amount=400) OR (plan_id='multimercado' AND amount=600) OR (plan_id='renda-imobiliaria' AND amount=800) OR (plan_id='acoes' AND amount=1000)));
DO $$
DECLARE definition text;
BEGIN
 definition:=pg_get_functiondef('public.credit_daily_earning(uuid,numeric,date)'::regprocedure);
 definition:=replace(definition, ' IF EXISTS(SELECT 1 FROM public.withdrawals', E' IF _inv.plan_id IN (''pos-fixado'',''prazo-fixo'',''imobiliario'',''multimercado'',''renda-imobiliaria'',''acoes'') AND _date >= ((_inv.confirmed_at AT TIME ZONE ''America/Sao_Paulo'')::date + 20) THEN RAISE EXCEPTION ''Este plano rende apenas nos seus 20 dias de vigência.''; END IF;\n IF EXISTS(SELECT 1 FROM public.withdrawals');
 EXECUTE definition;
END $$;