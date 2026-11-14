import { getPlano } from "@/lib/planos";

export type ContractTerms = {
  plan_id: string;
  contracted_duration_days?: number | null;
  contracted_annual_rate?: number | null;
  contracted_plan_name?: string | null;
};

export function investmentTerms(investment: ContractTerms) {
  const catalog = getPlano(investment.plan_id);
  if (!catalog) return null;
  return {
    ...catalog,
    nome: investment.contracted_plan_name ?? catalog.nome,
    liquidezDias: investment.contracted_duration_days ?? catalog.liquidezDias,
    taxaAnual: investment.contracted_annual_rate ?? catalog.taxaAnual,
  };
}