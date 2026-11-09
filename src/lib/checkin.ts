/** Check-in diário: bônus aleatório pago manualmente pelo administrador. */
export const CHECKIN_MIN = 0.5;
export const CHECKIN_MAX = 2;
export const CHECKIN_INTERVALO_MS = 24 * 60 * 60 * 1000;

/** Momento em que o próximo check-in fica liberado (null = já pode). */
export function proximoCheckin(ultimo: string | Date | null | undefined, agora: Date = new Date()): Date | null {
  if (!ultimo) return null;
  const libera = new Date(new Date(ultimo).getTime() + CHECKIN_INTERVALO_MS);
  return libera > agora ? libera : null;
}

export function formatarEspera(ms: number) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return `${h}h ${String(m).padStart(2, "0")}min`;
}
