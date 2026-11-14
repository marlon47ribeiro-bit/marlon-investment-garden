import { getPlano } from "@/lib/planos";

type InvestmentPeriod = { plan_id: string; status: string; confirmed_at: string | null };

/** Presentation-only lifecycle grouping; never changes financial eligibility. */
export function terminoPlano(investment: InvestmentPeriod): Date | null {
  const plan = getPlano(investment.plan_id);
  if (!plan || investment.status !== "ativo" || !investment.confirmed_at) return null;
  const confirmed = new Date(investment.confirmed_at);
  if (Number.isNaN(confirmed.getTime())) return null;
  return new Date(confirmed.getTime() + plan.liquidezDias * 86_400_000);
}

export function planoExpirado(investment: InvestmentPeriod, now: Date): boolean {
  const end = terminoPlano(investment);
  return Boolean(end && now.getTime() >= end.getTime());
}