CREATE OR REPLACE FUNCTION public.collective_activity_banner()
RETURNS TABLE(category text,week_start date,amount_floor numeric,customers_floor integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public
AS $$ BEGIN
 PERFORM public.assert_account_access();
 RETURN QUERY
 WITH cutoff AS (SELECT date_trunc('week',now() AT TIME ZONE 'America/Sao_Paulo') AS end_week),
 entries AS (
 SELECT 'investments'::text AS category,date_trunc('week',i.confirmed_at AT TIME ZONE 'America/Sao_Paulo')::date AS week_start,i.user_id,i.amount AS amount
 FROM public.investments i CROSS JOIN cutoff c
 WHERE i.status='ativo' AND i.confirmed_at IS NOT NULL AND i.amount>0 AND i.plan_id<>'gratis-3' AND i.cancelled_at IS NULL
 AND i.confirmed_at AT TIME ZONE 'America/Sao_Paulo' >= c.end_week-interval '4 weeks' AND i.confirmed_at AT TIME ZONE 'America/Sao_Paulo' < c.end_week
 UNION ALL
 SELECT 'withdrawals'::text,date_trunc('week',w.processed_at AT TIME ZONE 'America/Sao_Paulo')::date,w.user_id,w.net_amount
 FROM public.withdrawals w CROSS JOIN cutoff c
 WHERE w.status='pago' AND w.net_amount>0 AND w.processed_at AT TIME ZONE 'America/Sao_Paulo' >= c.end_week-interval '4 weeks' AND w.processed_at AT TIME ZONE 'America/Sao_Paulo' < c.end_week
 ), customer_totals AS (
 SELECT e.category,e.week_start,e.user_id,sum(e.amount) AS total FROM entries e GROUP BY e.category,e.week_start,e.user_id
 )
 SELECT t.category,t.week_start,floor(sum(t.total)/100)*100,(floor(count(*)::numeric/5)*5)::integer
 FROM customer_totals t GROUP BY t.category,t.week_start
 HAVING count(*)>=5 AND max(t.total)<sum(t.total)*0.5
 ORDER BY t.week_start DESC,t.category;
END $$;
REVOKE ALL ON FUNCTION public.collective_activity_banner() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.collective_activity_banner() TO authenticated,service_role;