export type InvestimentoParaTotal = { confirmed_at: string | null; amount: number | string };
export type SaqueParaTotal = { status: string; net_amount: number | string };

/**
 * Depósitos que entram no total do painel: plano com pagamento confirmado
 * e valor maior que zero. O plano grátis (valor 0) fica de fora; planos
 * cancelados depois da confirmação continuam contando, porque o dinheiro entrou.
 */
export function depositosConfirmados(investimentos: InvestimentoParaTotal[]) {
  return investimentos.filter((i) => i.confirmed_at && Number(i.amount) > 0);
}

export function totalDepositos(investimentos: InvestimentoParaTotal[]) {
  return Math.round((depositosConfirmados(investimentos).reduce((s, i) => s + Number(i.amount), 0) + Number.EPSILON) * 100) / 100;
}

/** Saques efetivamente pagos entram pelo valor líquido (já com a taxa descontada). */
export function saquesPagos(saques: SaqueParaTotal[]) {
  return saques.filter((s) => s.status === "pago");
}

export function totalSaquesPagos(saques: SaqueParaTotal[]) {
  return Math.round((saquesPagos(saques).reduce((s, item) => s + Number(item.net_amount), 0) + Number.EPSILON) * 100) / 100;
}
