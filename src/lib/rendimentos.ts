import { cicloDias, dataLiberacao } from "@/lib/planos";

export const PLANO_GRATIS_ID = "gratis-3";
export const DIAS_GRATIS = 3;
export type InvestimentoSaldo = { id: string; plan_id: string; amount: number | string; status: string; confirmed_at: string | null };
export type RendimentoSaldo = { investment_id: string; amount: number | string; earning_date: string };

export function temPlanoPago(investimentos: InvestimentoSaldo[]) {
  return investimentos.some((i) => i.status === "ativo" && i.confirmed_at !== null && Number(i.amount) > 0 && i.plan_id !== PLANO_GRATIS_ID);
}

export function fimPlanoGratis(confirmadoEm: string) {
  const inicio = new Date(confirmadoEm).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  return new Date(new Date(`${inicio}T03:00:00Z`).getTime() + DIAS_GRATIS * 86_400_000);
}

export function rendimentoDisponivel(r: RendimentoSaldo, investimentos: InvestimentoSaldo[], agora: Date) {
  const i = investimentos.find((item) => item.id === r.investment_id);
  return Boolean(i?.confirmed_at && agora >= dataLiberacao(i.plan_id, i.confirmed_at));
}

export function taxaResgatePlano(planoId: string, valor: number) {
  void planoId;
  return Math.round((valor * 0.20 + Number.EPSILON) * 100) / 100;
}

export function validarRendimento(valor: number) {
  return Number.isFinite(valor) && valor > 0 && valor <= 1_000_000 && Math.abs(Math.round(valor * 100) - valor * 100) < 1e-8
    ? null : "Informe um rendimento positivo com até duas casas decimais.";
}
