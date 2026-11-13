export const PREMIO_MINIMO = 0.5;
export const PREMIO_MAXIMO = 6;

export type Giro = { id: string; amount: number | string | null; spun_at: string | null };

export function girosDisponiveis(giros: Giro[]) {
  return giros.filter((g) => g.spun_at === null);
}

export function premiosRoleta(giros: Giro[]) {
  return giros.filter((g) => g.spun_at !== null && g.amount !== null).map((g) => ({ amount: Number(g.amount) }));
}

export function setorPremio(valor: number) {
  if (!Number.isFinite(valor) || valor < PREMIO_MINIMO || valor > PREMIO_MAXIMO) throw new Error("Prêmio inválido");
  return Math.min(11, Math.ceil(valor / 0.5) - 1);
}