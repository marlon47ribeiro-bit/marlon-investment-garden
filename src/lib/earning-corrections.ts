export function validarCorrecao(valor: number, motivo: string) {
  if (!Number.isFinite(valor) || valor < 0 || valor > 1_000_000 || Math.abs(Math.round(valor * 100) - valor * 100) >= 1e-8) return "Informe um valor de zero a R$ 1.000.000,00, com até duas casas decimais.";
  if (motivo.trim().length < 3 || motivo.trim().length > 300) return "Informe um motivo entre 3 e 300 caracteres.";
  return null;
}

export function valorCorrigido(original: number | string, ajustes: Array<{ amount: number | string }>) {
  return Math.round((Number(original) + ajustes.reduce((s, a) => s + Number(a.amount), 0)) * 100) / 100;
}