ALTER POLICY "Insert own pending" ON public.investments WITH CHECK (
 auth.uid()=user_id AND status='pendente' AND confirmed_at IS NULL AND (
 (plan_id='ciclo-7' AND amount=30) OR (plan_id='ciclo-15' AND amount=50) OR (plan_id='ciclo-30' AND amount=150) OR
 (plan_id='pos-fixado' AND amount=100) OR (plan_id='prazo-fixo' AND amount=250) OR (plan_id='imobiliario' AND amount=400) OR (plan_id='multimercado' AND amount=600) OR (plan_id='renda-imobiliaria' AND amount=800) OR (plan_id='acoes' AND amount=1000) OR
 (plan_id='pos-fixado-flexivel' AND amount BETWEEN 20 AND 550) OR (plan_id='prazo-fixo-flexivel' AND amount BETWEEN 50 AND 550) OR (plan_id='imobiliario-flexivel' AND amount BETWEEN 100 AND 500) OR (plan_id='multimercado-flexivel' AND amount BETWEEN 30 AND 450) OR (plan_id='renda-imobiliaria-flexivel' AND amount BETWEEN 20 AND 400) OR (plan_id='acoes-flexivel' AND amount BETWEEN 25 AND 550)
 ));
DO $$
DECLARE definition text;
BEGIN
 definition:=pg_get_functiondef('public.credit_daily_earning(uuid,numeric,date)'::regprocedure);
 IF position('''pos-fixado'',''prazo-fixo'',''imobiliario'',''multimercado'',''renda-imobiliaria'',''acoes''' IN definition)=0 THEN
  RAISE EXCEPTION 'Expected daily-plan earnings guard not found';
 END IF;
 definition:=replace(definition, '''pos-fixado'',''prazo-fixo'',''imobiliario'',''multimercado'',''renda-imobiliaria'',''acoes''', '''pos-fixado'',''prazo-fixo'',''imobiliario'',''multimercado'',''renda-imobiliaria'',''acoes'',''pos-fixado-flexivel'',''prazo-fixo-flexivel'',''imobiliario-flexivel'',''multimercado-flexivel'',''renda-imobiliaria-flexivel'',''acoes-flexivel''');
 EXECUTE definition;
END $$;