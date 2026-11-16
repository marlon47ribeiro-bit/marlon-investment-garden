export type Categoria = "Ciclo" | "Pós-fixado" | "Prazo fixo" | "Imobiliário" | "Multimercado" | "Ações";
export type Risco = "Oscila menos (tem risco)" | "Risco moderado" | "Risco alto";

export type Plano = {
  id: string;
  nome: string;
  categoria: Categoria;
  risco: Risco;
  descricao: string;
  taxaAnual: number; // base anual usada para calcular a taxa mensal exibida
  comoFunciona: string;
  liquidezDias: number;
  min: number;
  max: number;
  destaque?: boolean;
  gratis?: boolean;
};

export const CATEGORIAS: Categoria[] = ["Ciclo", "Pós-fixado", "Prazo fixo", "Imobiliário", "Multimercado", "Ações"];

export const PLANOS: Plano[] = [
  { id: "gratis-3", comoFunciona: "Você ativa sem pagar. Durante 3 dias o administrador lança os rendimentos diários na sua carteira. Ao fim dos 3 dias o plano encerra. Para sacar, é preciso ter um plano pago confirmado.", nome: "Plano Grátis 3 dias", categoria: "Ciclo", risco: "Oscila menos (tem risco)", descricao: "Grátis por 3 dias, com rendimentos diários lançados pelo administrador. Uma ativação por cliente. Para sacar, é necessário um plano pago e confirmado.", taxaAnual: 0, liquidezDias: 3, min: 0, max: 0, gratis: true, destaque: true },
  { id: "ciclo-7", comoFunciona: "Você paga R$ 30,00 via Pix. Após a confirmação, o ciclo de 7 dias começa. O valor fica travado até o fim do ciclo; na data de liberação o botão Resgatar aparece na carteira, com taxa de 14% sobre o valor resgatado. O bônus do check-in diário e os rendimentos diários entram no seu saldo de saque.", nome: "Plano Ciclo 7 dias", categoria: "Ciclo", risco: "Oscila menos (tem risco)", descricao: "Aplicação de R$ 30,00 por um ciclo de 7 dias. O resgate fica disponível no final do ciclo.", taxaAnual: 9, liquidezDias: 7, min: 30, max: 30, destaque: true },
  { id: "ciclo-15", comoFunciona: "Você paga R$ 50,00 via Pix. Após a confirmação, o ciclo de 15 dias começa. O valor fica travado até o fim do ciclo; na data de liberação o botão Resgatar aparece na carteira, com taxa de 14% sobre o valor resgatado. O bônus do check-in diário e os rendimentos diários entram no seu saldo de saque.", nome: "Plano Ciclo 15 dias", categoria: "Ciclo", risco: "Oscila menos (tem risco)", descricao: "Aplicação de R$ 50,00 por um ciclo de 15 dias. O resgate fica disponível no final do ciclo.", taxaAnual: 10, liquidezDias: 15, min: 50, max: 50, destaque: true },
  { id: "ciclo-30", comoFunciona: "Você paga R$ 150,00 via Pix. Após a confirmação, o ciclo de 30 dias começa. O valor fica travado até o fim do ciclo; na data de liberação o botão Resgatar aparece na carteira, com taxa de 14% sobre o valor resgatado. O bônus do check-in diário e os rendimentos diários entram no seu saldo de saque.", nome: "Plano Ciclo 30 dias", categoria: "Ciclo", risco: "Oscila menos (tem risco)", descricao: "Aplicação de R$ 150,00 por um ciclo de 30 dias. O resgate fica disponível no final do ciclo.", taxaAnual: 11, liquidezDias: 30, min: 150, max: 150, destaque: true },
  { id: "pos-fixado", comoFunciona: "Você paga R$ 100,00 via Pix para ativar o plano de 20 dias. Após a confirmação, o administrador lança os rendimentos diários na sua carteira. Os rendimentos diários e o bônus do check-in diário entram juntos no seu saldo de saque. Os saques são diários, com taxa de 14%, e exigem um plano pago confirmado.", nome: "Plano Pós-fixado", categoria: "Pós-fixado", risco: "Oscila menos (tem risco)", descricao: "Busca acompanhar juros pós-fixados. Prazo de 20 dias. Não é título público e pode haver perdas.", taxaAnual: 9.5, liquidezDias: 20, min: 100, max: 100, destaque: true },
  { id: "prazo-fixo", comoFunciona: "Você paga R$ 250,00 via Pix para ativar o plano de 20 dias. Após a confirmação, o administrador lança os rendimentos diários na sua carteira. Os rendimentos diários e o bônus do check-in diário entram juntos no seu saldo de saque. Os saques são diários, com taxa de 14%, e exigem um plano pago confirmado.", nome: "Plano Prazo Fixo", categoria: "Prazo fixo", risco: "Oscila menos (tem risco)", descricao: "Valor fica aplicado por 20 dias; o resgate antes do prazo não é possível.", taxaAnual: 10, liquidezDias: 20, min: 250, max: 250 },
  { id: "imobiliario", comoFunciona: "Você paga R$ 400,00 via Pix para ativar o plano de 20 dias. Após a confirmação, o administrador lança os rendimentos diários na sua carteira. Os rendimentos diários e o bônus do check-in diário entram juntos no seu saldo de saque. Os saques são diários, com taxa de 14%, e exigem um plano pago confirmado.", nome: "Plano Imobiliário", categoria: "Imobiliário", risco: "Oscila menos (tem risco)", descricao: "Ligado ao setor imobiliário, com prazo de 20 dias. Pode haver impostos, e o valor aplicado pode cair.", taxaAnual: 9, liquidezDias: 20, min: 400, max: 400 },
  { id: "multimercado", comoFunciona: "Você paga R$ 600,00 via Pix para ativar o plano de 20 dias. Após a confirmação, o administrador lança os rendimentos diários na sua carteira. Os rendimentos diários e o bônus do check-in diário entram juntos no seu saldo de saque. Os saques são diários, com taxa de 14%, e exigem um plano pago confirmado.", nome: "Plano Multimercado", categoria: "Multimercado", risco: "Risco moderado", descricao: "Mistura estratégias de juros, câmbio e bolsa por 20 dias. O valor oscila e pode haver perdas.", taxaAnual: 11, liquidezDias: 20, min: 600, max: 600, destaque: true },
  { id: "renda-imobiliaria", comoFunciona: "Você paga R$ 800,00 via Pix para ativar o plano de 20 dias. Após a confirmação, o administrador lança os rendimentos diários na sua carteira. Os rendimentos diários e o bônus do check-in diário entram juntos no seu saldo de saque. Os saques são diários, com taxa de 14%, e exigem um plano pago confirmado.", nome: "Plano Renda Imobiliária", categoria: "Imobiliário", risco: "Risco moderado", descricao: "Busca gerar renda com ativos imobiliários em 20 dias. Os rendimentos podem ser zero e o valor aplicado pode cair.", taxaAnual: 10.5, liquidezDias: 20, min: 800, max: 800 },
  { id: "acoes", comoFunciona: "Você paga R$ 1000,00 via Pix para ativar o plano de 20 dias. Após a confirmação, o administrador lança os rendimentos diários na sua carteira. Os rendimentos diários e o bônus do check-in diário entram juntos no seu saldo de saque. Os saques são diários, com taxa de 14%, e exigem um plano pago confirmado.", nome: "Plano Ações", categoria: "Ações", risco: "Risco alto", descricao: "Investimento em ações por 20 dias, com alta oscilação. As perdas podem ser grandes.", taxaAnual: 13, liquidezDias: 20, min: 1000, max: 1000, destaque: true },
];

// Separate identifiers preserve the purchase rules and history of fixed-price plans.
const LIMITES_FLEXIVEIS = [
  ["pos-fixado", 20, 550],
  ["prazo-fixo", 50, 550],
  ["imobiliario", 100, 500],
  ["multimercado", 30, 450],
  ["renda-imobiliaria", 20, 400],
  ["acoes", 25, 550],
] as const;

for (const [id, min, max] of LIMITES_FLEXIVEIS) {
  const original = PLANOS.find((plano) => plano.id === id);
  if (!original) continue;
  PLANOS.push({
    ...original,
    id: `${id}-flexivel`,
    nome: `${original.nome} — Valor à escolha`,
    min,
    max,
    destaque: false,
    comoFunciona: `Você escolhe entre ${formatarLimite(min)} e ${formatarLimite(max)} e paga via Pix para ativar o plano de 20 dias. Após a confirmação, o administrador lança os rendimentos diários na sua carteira. Os rendimentos e o bônus do check-in entram juntos no saldo de saque. Os saques são diários, com taxa de 14%, e exigem um plano pago confirmado.`,
  });
}

function formatarLimite(valor: number) {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export const APLICACAO_MIN = 20;
export const APLICACAO_MAX = 1000;

export const getPlano = (id: string) => PLANOS.find((p) => p.id === id);

/** Dias de trava do ciclo (0 = resgate liberado diariamente). Deve casar com investment_cycle_days no banco. */
export function cicloDias(planoId: string): number {
  return ({ "ciclo-7": 7, "ciclo-15": 15, "ciclo-30": 30 } as Record<string, number>)[planoId] ?? 0;
}

/** Data em que o resgate é liberado, a partir da confirmação do pagamento. */
export function dataLiberacao(planoId: string, confirmadoEm: string | Date): Date {
  return new Date(new Date(confirmadoEm).getTime() + cicloDias(planoId) * 86_400_000);
}

export const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
/** Converte a taxa anual em taxa mensal equivalente (%). */
export const taxaMensal = (taxaAnual: number) => (Math.pow(1 + taxaAnual / 100, 1 / 12) - 1) * 100;
export const formatPct = (taxaAnual: number) => `${taxaMensal(taxaAnual).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% ao mês`;

/** Valida plano e valor. Retorna mensagem de erro ou null. */
export function validarAplicacao(planoId: string, valor: number): string | null {
  const p = getPlano(planoId);
  if (!p) return "Plano inválido.";
  if (!Number.isFinite(valor)) return "Valor inválido.";
  if (valor < p.min || valor > p.max) return `Para este plano o valor deve ficar entre ${formatBRL(p.min)} e ${formatBRL(p.max)}.`;
  return null;
}

/** Rendimento simulado (ilustrativo) com juros compostos pelo número de dias. */
export function simularRendimento(valor: number, taxaAnual: number, dias: number) {
  const r = valor * (Math.pow(1 + taxaAnual / 100, dias / 365) - 1);
  return Math.round(r * 100) / 100;
}

/** Chave Pix de recebimento (e-mail). */
export const PIX_CHAVE = "marlon.47ribeiro@gmail.com";
export const PIX_NOME = "Marvex Invest";
export const PIX_CIDADE = "Sao Paulo";
