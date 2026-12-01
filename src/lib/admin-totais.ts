export type InvestimentoParaTotal = { confirmed_at: string | null; amount: number | string; promo_bonus_for?: string | null };
export type SaqueParaTotal = { status: string; net_amount: number | string };

/**
 * Deposits counted in the admin totals: confirmed paid plans with a positive amount.
 * Promotional bonus plans are not customer deposits and must not inflate received totals.
 */
export function depositosConfirmados(investimentos: InvestimentoParaTotal[]) {
  return investimentos.filter((i) => i.confirmed_at && Number(i.amount) > 0 && !i.promo_bonus_for);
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
