ALTER TABLE public.investments ADD COLUMN IF NOT EXISTS contracted_duration_days integer, ADD COLUMN IF NOT EXISTS contracted_annual_rate numeric, ADD COLUMN IF NOT EXISTS contracted_plan_name text;
UPDATE public.investments SET contracted_duration_days=CASE WHEN plan_id='gratis-3' THEN 3 WHEN plan_id='ciclo-7' THEN 7 WHEN plan_id='ciclo-15' THEN 15 WHEN plan_id='ciclo-30' THEN 30 WHEN plan_id IN ('pos-fixado','prazo-fixo','imobiliario','multimercado','renda-imobiliaria','acoes') AND created_at < to_timestamp(1794647490346::numeric/1000) THEN 30 ELSE 20 END,
contracted_annual_rate=CASE replace(plan_id,'-flexivel','') WHEN 'gratis-3' THEN 0 WHEN 'ciclo-7' THEN 9 WHEN 'ciclo-15' THEN 10 WHEN 'ciclo-30' THEN 11 WHEN 'pos-fixado' THEN 9.5 WHEN 'prazo-fixo' THEN 10 WHEN 'imobiliario' THEN 9 WHEN 'multimercado' THEN 11 WHEN 'renda-imobiliaria' THEN 10.5 WHEN 'acoes' THEN 13 END,
contracted_plan_name=CASE replace(plan_id,'-flexivel','') WHEN 'gratis-3' THEN 'Plano Grátis 3 dias' WHEN 'ciclo-7' THEN 'Plano Ciclo 7 dias' WHEN 'ciclo-15' THEN 'Plano Ciclo 15 dias' WHEN 'ciclo-30' THEN 'Plano Ciclo 30 dias' WHEN 'pos-fixado' THEN 'Plano Pós-fixado' WHEN 'prazo-fixo' THEN 'Plano Prazo Fixo' WHEN 'imobiliario' THEN 'Plano Imobiliário' WHEN 'multimercado' THEN 'Plano Multimercado' WHEN 'renda-imobiliaria' THEN 'Plano Renda Imobiliária' WHEN 'acoes' THEN 'Plano Ações' ELSE plan_id END || CASE WHEN plan_id LIKE '%-flexivel' THEN ' — Valor à escolha' ELSE '' END
WHERE contracted_duration_days IS NULL;
CREATE OR REPLACE FUNCTION public.freeze_investment_contract() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF NEW.amount IS DISTINCT FROM OLD.amount OR NEW.plan_id IS DISTINCT FROM OLD.plan_id OR NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.created_at IS DISTINCT FROM OLD.created_at OR NEW.contracted_duration_days IS DISTINCT FROM OLD.contracted_duration_days OR NEW.contracted_annual_rate IS DISTINCT FROM OLD.contracted_annual_rate OR NEW.contracted_plan_name IS DISTINCT FROM OLD.contracted_plan_name THEN RAISE EXCEPTION 'As condições da aplicação contratada não podem ser alteradas.'; END IF;
  RETURN NEW;
 END IF;
 NEW.created_at:=clock_timestamp();
 NEW.contracted_duration_days:=CASE NEW.plan_id WHEN 'gratis-3' THEN 3 WHEN 'ciclo-7' THEN 7 WHEN 'ciclo-15' THEN 15 WHEN 'ciclo-30' THEN 30 ELSE 20 END;
 NEW.contracted_annual_rate:=CASE replace(NEW.plan_id,'-flexivel','') WHEN 'gratis-3' THEN 0 WHEN 'ciclo-7' THEN 9 WHEN 'ciclo-15' THEN 10 WHEN 'ciclo-30' THEN 11 WHEN 'pos-fixado' THEN 9.5 WHEN 'prazo-fixo' THEN 10 WHEN 'imobiliario' THEN 9 WHEN 'multimercado' THEN 11 WHEN 'renda-imobiliaria' THEN 10.5 WHEN 'acoes' THEN 13 END;
 IF NEW.contracted_annual_rate IS NULL THEN RAISE EXCEPTION 'Plano inválido.'; END IF;
 NEW.contracted_plan_name:=CASE replace(NEW.plan_id,'-flexivel','') WHEN 'gratis-3' THEN 'Plano Grátis 3 dias' WHEN 'ciclo-7' THEN 'Plano Ciclo 7 dias' WHEN 'ciclo-15' THEN 'Plano Ciclo 15 dias' WHEN 'ciclo-30' THEN 'Plano Ciclo 30 dias' WHEN 'pos-fixado' THEN 'Plano Pós-fixado' WHEN 'prazo-fixo' THEN 'Plano Prazo Fixo' WHEN 'imobiliario' THEN 'Plano Imobiliário' WHEN 'multimercado' THEN 'Plano Multimercado' WHEN 'renda-imobiliaria' THEN 'Plano Renda Imobiliária' WHEN 'acoes' THEN 'Plano Ações' END || CASE WHEN NEW.plan_id LIKE '%-flexivel' THEN ' — Valor à escolha' ELSE '' END;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.freeze_investment_contract() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER freeze_investment_contract BEFORE INSERT OR UPDATE ON public.investments FOR EACH ROW EXECUTE FUNCTION public.freeze_investment_contract();
DO $$ DECLARE definition text; old_guard text; BEGIN
 definition:=pg_get_functiondef('public.credit_daily_earning(uuid,numeric,date)'::regprocedure);
 old_guard:='IF _inv.plan_id IN (''pos-fixado'',''prazo-fixo'',''imobiliario'',''multimercado'',''renda-imobiliaria'',''acoes'',''pos-fixado-flexivel'',''prazo-fixo-flexivel'',''imobiliario-flexivel'',''multimercado-flexivel'',''renda-imobiliaria-flexivel'',''acoes-flexivel'') AND _date >= ((_inv.confirmed_at AT TIME ZONE ''America/Sao_Paulo'')::date + 20) THEN RAISE EXCEPTION ''Este plano rende apenas nos seus 20 dias de vigência.''; END IF;';
 IF position(old_guard IN definition)=0 THEN RAISE EXCEPTION 'Expected earnings duration guard not found'; END IF;
 definition:=replace(definition,old_guard,'IF _inv.plan_id IN (''pos-fixado'',''prazo-fixo'',''imobiliario'',''multimercado'',''renda-imobiliaria'',''acoes'',''pos-fixado-flexivel'',''prazo-fixo-flexivel'',''imobiliario-flexivel'',''multimercado-flexivel'',''renda-imobiliaria-flexivel'',''acoes-flexivel'') AND _date >= ((_inv.confirmed_at AT TIME ZONE ''America/Sao_Paulo'')::date + _inv.contracted_duration_days) THEN RAISE EXCEPTION ''Este plano rende apenas nos seus % dias contratados.'', _inv.contracted_duration_days; END IF;');
 EXECUTE definition;
END $$;