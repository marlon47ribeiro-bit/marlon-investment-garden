export const SAQUE_MINIMO = 10;
export const TAXA_SAQUE = 0.14;

export const AVISO_SAQUES_PAUSADOS = "Os saques estão temporariamente suspensos e serão liberados no lançamento da plataforma.";
export const AVISO_SAQUE_EM_ANDAMENTO = "No momento, cada cliente pode ter apenas um saque em andamento. Aguarde a conclusão do seu pedido atual para solicitar outro.";

/** Bloqueios de limite de saque: suspensão geral da plataforma ou um pedido já em andamento. */
export function bloqueioLimiteSaque({ pausado, temPendente }: { pausado: boolean; temPendente: boolean }): "pausado" | "em_andamento" | null {
  if (pausado) return "pausado";
  if (temPendente) return "em_andamento";
  return null;
}

export type CheckinParaSaldo = { amount: number | string; paid: boolean };
export type SaqueParaSaldo = { amount: number | string; status: string; investment_id?: string | null };

export function calcularTaxaSaque(valor: number) {
  return Math.round((valor * TAXA_SAQUE + Number.EPSILON) * 100) / 100;
}

export function calcularSaldoDisponivel(checkins: CheckinParaSaldo[], saques: SaqueParaSaldo[], rendimentos: Array<{ amount: number | string }> = []) {
  const bonus = checkins.filter((c) => !c.paid).reduce((total, c) => total + Number(c.amount), 0);
  const comprometido = saques
    .filter((s) => !s.investment_id && (s.status === "pendente" || s.status === "pago"))
    .reduce((total, s) => total + Number(s.amount), 0);
  const ganhos = rendimentos.reduce((total, r) => total + Number(r.amount), 0);
  return Math.round((bonus + ganhos - comprometido + Number.EPSILON) * 100) / 100;
}

function horarioEmSaoPaulo(agora: Date) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(agora);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value ?? "";
  const dias: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return { data: `${valor("year")}-${valor("month")}-${valor("day")}`, dia: dias[valor("weekday")] ?? 0, minutos: Number(valor("hour")) * 60 + Number(valor("minute")) };
}

export const FIM_HORARIO_ESPECIAL = new Date("2026-11-15T11:30:00-03:00").getTime();

export function avisoHorarioEspecialVisivel(agora: Date) {
  return agora.getTime() < FIM_HORARIO_ESPECIAL;
}

export function horarioSaqueTexto(agora: Date) {
  return avisoHorarioEspecialVisivel(agora)
    ? "Excepcionalmente em 15/11/2026, das 08:30 até antes das 11:30 (Brasília). Depois, segunda a sexta, das 10:00 até antes das 17:00."
    : "Saques disponíveis de segunda a sexta, das 10:00 às 17:00 (horário de Brasília).";
}

export function saqueDentroDoHorario(agora: Date) {
  const { data, dia, minutos } = horarioEmSaoPaulo(agora);
  if (data === "2026-11-15") return minutos >= 8 * 60 + 30 && minutos < 11 * 60 + 30;
  return dia >= 1 && dia <= 5 && minutos >= 10 * 60 && minutos < 17 * 60;
}

type CompraEspecial = { created_at: string; confirmed_at: string | null; status: string; plan_id: string; amount: number | string; cancelled_at?: string | null };

export function elegivelSaqueEspecial(investimentos: CompraEspecial[], agora: Date) {
  if (horarioEmSaoPaulo(agora).data !== "2026-11-15") return true;
  return investimentos.some(i => i.status === "ativo" && !i.cancelled_at && i.plan_id !== "gratis-3" && Number(i.amount) > 0 && i.confirmed_at && horarioEmSaoPaulo(new Date(i.created_at)).data === "2026-11-14" && horarioEmSaoPaulo(new Date(i.confirmed_at)).data === "2026-11-14");
}

export const RESTRICAO_SAQUE_ESPECIAL = "Os saques de 15/11 são exclusivos para clientes com plano pago comprado e confirmado em 14/11, no horário de Brasília.";

// Presentation only: payment is evidenced by an active, confirmed paid plan,
// never inferred from a pending application or from the spendable balance.
export function motivoBloqueioEspecial(investimentos: CompraEspecial[], agora: Date) {
  if (horarioEmSaoPaulo(agora).data !== "2026-11-15" || elegivelSaqueEspecial(investimentos, agora)) return null;
  const pagos = investimentos.filter(i => i.plan_id !== "gratis-3" && Number(i.amount) > 0);
  const ontem = pagos.filter(i => horarioEmSaoPaulo(new Date(i.created_at)).data === "2026-11-14");
  if (ontem.length === 0) return {
    codigo: "sem_compra_ontem",
    titulo: "Sem plano pago comprado ontem",
    descricao: pagos.some(i => i.status === "ativo" && i.confirmed_at)
      ? "Sua conta tem pagamento de plano confirmado, mas não há um plano pago comprado em 14/11. Um depósito ou plano de outra data não libera o saque especial de hoje."
      : "Não há plano pago comprado em 14/11 nem depósito confirmado em um plano pago na sua conta. O plano grátis não atende à condição do saque especial.",
  };
  if (ontem.every(i => i.cancelled_at || i.status === "recusado")) return {
    codigo: "plano_indisponivel", titulo: "Plano de ontem cancelado ou recusado",
    descricao: "Os planos pagos comprados em 14/11 na sua conta estão cancelados ou recusados. É necessário um plano ativo e não cancelado.",
  };
  const disponiveis = ontem.filter(i => !i.cancelled_at && i.status !== "recusado");
  if (!disponiveis.some(i => i.status === "ativo" && i.confirmed_at)) return {
    codigo: "deposito_nao_confirmado", titulo: "Depósito do plano de ontem não confirmado",
    descricao: "Existe um pedido de plano pago em 14/11, mas não há pagamento confirmado com plano ativo. Se você já enviou o Pix, a confirmação ainda não está registrada; um pedido pendente não comprova o depósito.",
  };
  return {
    codigo: "confirmacao_fora_de_ontem", titulo: "Pagamento não confirmado ontem",
    descricao: "O plano comprado em 14/11 não teve o pagamento confirmado em 14/11, no horário de Brasília. Compra e confirmação precisam ser de ontem e pertencer ao mesmo plano.",
  };
}

export function bloqueiosSaque({ agora, planoPago, elegivelEspecial }: { agora: Date; planoPago: boolean; elegivelEspecial: boolean }): Array<"horario_fechado" | "sem_compra_confirmada_14_11" | "sem_plano_pago"> {
  const motivos: Array<"horario_fechado" | "sem_compra_confirmada_14_11" | "sem_plano_pago"> = [];
  if (!saqueDentroDoHorario(agora)) motivos.push("horario_fechado");
  if (horarioEmSaoPaulo(agora).data === "2026-11-15" && !elegivelEspecial) motivos.push("sem_compra_confirmada_14_11");
  else if (!planoPago) motivos.push("sem_plano_pago");
  return motivos;
}

export const TIPOS_CHAVE_PIX = [
  { valor: "cpf", rotulo: "CPF", placeholder: "000.000.000-00" },
  { valor: "email", rotulo: "E-mail", placeholder: "seuemail@exemplo.com" },
  { valor: "celular", rotulo: "Número de celular", placeholder: "+55 11 99999-9999" },
  { valor: "aleatoria", rotulo: "Chave aleatória", placeholder: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" },
] as const;

export type TipoChavePix = (typeof TIPOS_CHAVE_PIX)[number]["valor"];

/** Remove a formatação e devolve a chave pronta para registrar. */
export function normalizarChavePix(tipo: TipoChavePix, chave: string) {
  const limpa = chave.trim();
  if (tipo === "cpf") return limpa.replace(/\D/g, "");
  if (tipo === "celular") return limpa.replace(/[^\d+]/g, "");
  return limpa.toLowerCase();
}

/** Valida a chave conforme o tipo escolhido pelo cliente. */
export function validarChavePix(tipo: TipoChavePix, chave: string): string | null {
  const normalizada = normalizarChavePix(tipo, chave);
  if (tipo === "cpf") return /^\d{11}$/.test(normalizada) ? null : "Informe um CPF válido com 11 dígitos.";
  if (tipo === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizada) && normalizada.length <= 77 ? null : "Informe um e-mail válido.";
  if (tipo === "celular") {
    const digitos = normalizada.replace(/^\+/, "");
    return /^(55)?\d{10,11}$/.test(digitos) ? null : "Informe um celular válido com DDD, ex.: +55 11 99999-9999.";
  }
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(normalizada)
    ? null
    : "Informe a chave aleatória completa, no formato xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.";
}

export function validarSaque({ valor, saldo, chavePix, agora, planoPago = true, elegivelEspecial = true }: { valor: number; saldo: number; chavePix: string; agora: Date; planoPago?: boolean; elegivelEspecial?: boolean }) {
  if (!planoPago) return "Para sacar, você precisa ter um plano pago e confirmado. O plano grátis não libera saques.";
  if (!elegivelEspecial) return RESTRICAO_SAQUE_ESPECIAL;
  if (!saqueDentroDoHorario(agora)) return horarioSaqueTexto(agora);
  if (!Number.isFinite(valor) || valor < SAQUE_MINIMO) return "O valor mínimo para saque é R$ 10,00.";
  if (Math.round(valor * 100) !== valor * 100) return "Use no máximo duas casas decimais.";
  if (valor > saldo) return "Saldo disponível insuficiente para este saque.";
  const chave = chavePix.trim();
  if (chave.length < 3 || chave.length > 140) return "Informe uma chave Pix válida.";
  return null;
}
