import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownToLine, ArrowLeft, CheckCircle2, Clock3, KeyRound, WalletCards } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { listarMeusCheckins } from "@/lib/checkin.functions";
import { formatBRL } from "@/lib/planos";
import { calcularTaxaSaque, SAQUE_MINIMO, validarSaque, horarioSaqueTexto, elegivelSaqueEspecial, bloqueiosSaque, motivoBloqueioEspecial, TIPOS_CHAVE_PIX, normalizarChavePix, validarChavePix, AVISO_SAQUES_PAUSADOS, AVISO_SAQUE_EM_ANDAMENTO, bloqueioLimiteSaque, type TipoChavePix } from "@/lib/saques";
import { listarMeusSaques, marcarNotificacoesSaqueVistas, solicitarSaque, meuSaldoSaque, saquesPausados } from "@/lib/saques.functions";
import { listarMeusRendimentos } from "@/lib/rendimentos.functions";
import { listMyInvestments } from "@/lib/investments.functions";
import { temPlanoPago, rendimentoDisponivel } from "@/lib/rendimentos";
import { Button } from "@/components/ui/button";
import { WithdrawalReceipt } from "@/components/WithdrawalReceipt";
import { SpecialWithdrawalNotice } from "@/components/SpecialWithdrawalNotice";
import { useWithdrawalClock } from "@/hooks/use-withdrawal-clock";

export const Route = createFileRoute("/_authenticated/saques")({
  head: () => ({
    meta: [
      { title: "Carteira de saques — Marvex Invest" },
      { name: "description", content: "Solicite o saque dos seus bônus de check-in via Pix." },
      { property: "og:title", content: "Carteira de saques — Marvex Invest" },
      { property: "og:description", content: "Saldo de bônus e solicitações de saque via Pix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Saques,
});

const statusLabel: Record<string, string> = { pendente: "Aguardando pagamento", pago: "Pago", recusado: "Recusado" };

function Saques() {
  const qc = useQueryClient();
  const listarCheckins = useServerFn(listarMeusCheckins);
  const listarSaques = useServerFn(listarMeusSaques);
  const solicitar = useServerFn(solicitarSaque);
  const saldoFn = useServerFn(meuSaldoSaque);
  const { data: saldo = 0, isLoading: carregandoSaldo, error: erroSaldo } = useQuery({ queryKey: ["saldo-saque"], queryFn: () => saldoFn(), refetchInterval: 30_000 });
  const rendimentosFn = useServerFn(listarMeusRendimentos);
  const investimentosFn = useServerFn(listMyInvestments);
  const { data: rendimentos = [], isLoading: carregandoRendimentos } = useQuery({ queryKey: ["meus-rendimentos"], queryFn: () => rendimentosFn() });
  const { data: investimentos = [], isLoading: carregandoInvestimentos, error: erroInvestimentos } = useQuery({ queryKey: ["minhas"], queryFn: () => investimentosFn() });
  const { isLoading: carregandoCheckins } = useQuery({ queryKey: ["checkins"], queryFn: () => listarCheckins() });
  const { data: saques = [], isLoading: carregandoSaques } = useQuery({ queryKey: ["meus-saques"], queryFn: () => listarSaques() });
  const pausadosFn = useServerFn(saquesPausados);
  const { data: pausado = false } = useQuery({ queryKey: ["saques-pausados"], queryFn: () => pausadosFn(), refetchInterval: 30_000 });
  const marcarVistas = useServerFn(marcarNotificacoesSaqueVistas);
  const [novidades, setNovidades] = useState<typeof saques>([]);
  useEffect(() => {
    const naoVistos = saques.filter((s) => s.status !== "pendente" && !s.user_seen_at);
    if (naoVistos.length === 0) return;
    setNovidades((atual) => [...naoVistos, ...atual.filter((a) => !naoVistos.some((n) => n.id === a.id))]);
    void marcarVistas().then(() => qc.invalidateQueries({ queryKey: ["notificacoes-saque"] }));
  }, [saques]);
  const [valor, setValor] = useState("10");
  const [tipoChave, setTipoChave] = useState<TipoChavePix>("cpf");
  const [chavePix, setChavePix] = useState("");
  const [confirmando, setConfirmando] = useState(false);
  const enviandoRef = useRef(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [pedidoRegistrado, setPedidoRegistrado] = useState<{ id: string; amount: number | string; net_amount: number | string } | null>(null);
  useEffect(() => {
    if (!pedidoRegistrado || !saques.some((s) => s.id === pedidoRegistrado.id)) return;
    const timer = window.setTimeout(() => {
      document.getElementById(`saque-${pedidoRegistrado.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 150);
    return () => window.clearTimeout(timer);
  }, [pedidoRegistrado, saques]);
  const agora = useWithdrawalClock();

  const numero = Number(valor.replace(",", "."));
  const taxa = Number.isFinite(numero) && numero > 0 ? calcularTaxaSaque(numero) : 0;
  const erro = validarSaque({ valor: numero, saldo, chavePix, agora, planoPago: temPlanoPago(investimentos), elegivelEspecial: elegivelSaqueEspecial(investimentos, agora) }) ?? validarChavePix(tipoChave, chavePix);
  const bloqueios = bloqueiosSaque({ agora, planoPago: temPlanoPago(investimentos), elegivelEspecial: elegivelSaqueEspecial(investimentos, agora) });
  const motivoEspecial = motivoBloqueioEspecial(investimentos, agora);
  const pendente = saques.filter((s) => s.status === "pendente").reduce((total, s) => total + Number(s.amount), 0);
  const limiteBloqueio = bloqueioLimiteSaque({ pausado, temPendente: saques.some((s) => s.status === "pendente") });
  const recebido = saques.filter((s) => s.status === "pago").reduce((total, s) => total + Number(s.net_amount), 0);

  const confirmarSaque = () => {
    if (enviandoRef.current || mut.isPending || limiteBloqueio) return;
    enviandoRef.current = true;
    setErroEnvio(null);
    mut.mutate();
  };

  const mut = useMutation({
    mutationFn: () => solicitar({ data: { amount: numero, pixKey: normalizarChavePix(tipoChave, chavePix) } }),
    onSettled: () => { enviandoRef.current = false; },
    onSuccess: (saque) => {
      toast.success(`Saque solicitado. Você receberá ${formatBRL(Number(saque.net_amount))} após a confirmação.`);
      setChavePix("");
      setConfirmando(false);
      setErroEnvio(null);
      setPedidoRegistrado({ id: saque.id, amount: saque.amount, net_amount: saque.net_amount });
      qc.invalidateQueries({ queryKey: ["meus-saques"] });
      qc.invalidateQueries({ queryKey: ["saldo-saque"] });
    },
    onError: (e: Error) => setErroEnvio(e.message),
  });

  return (
    <>
      {novidades.length > 0 && (
        <section className="mx-auto max-w-6xl px-5 pt-5" aria-live="polite">
          <div className="space-y-2">
            {novidades.map((n) => (
              <div key={n.id} className={`rounded-2xl border p-4 text-sm ${n.status === "pago" ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}>
                <p className="font-medium">
                  {n.status === "pago"
                    ? `Seu saque de ${formatBRL(Number(n.amount))} foi pago: ${formatBRL(Number(n.net_amount))} enviados via Pix.`
                    : `Seu saque de ${formatBRL(Number(n.amount))} foi recusado e o valor voltou para seu saldo.`}
                </p>
                {n.status === "recusado" && n.rejection_reason && <p className="mt-1">Motivo: {n.rejection_reason}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="bg-ink text-ink-foreground">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:py-12">
          <Link to="/carteira" search={{ plano: undefined }} className="inline-flex items-center gap-2 text-sm opacity-70 hover:opacity-100">
            <ArrowLeft className="size-4" /> Minha carteira
          </Link>
          <div className="mt-7 flex items-center gap-3">
            <span className="rounded-xl bg-gold/15 p-2.5 text-gold"><WalletCards className="size-6" /></span>
            <p className="text-sm font-medium uppercase tracking-[0.2em] text-gold">Bônus e rendimentos</p>
          </div>
          <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">Carteira de saques</h1>
          <p className="mt-3 max-w-2xl text-sm opacity-75 sm:text-base">Bônus e rendimentos liberados para transferência via Pix. Para sacar, é necessário um plano pago e confirmado.</p>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <Stat label="Saldo disponível" value={carregandoSaldo ? "Aguarde..." : erroSaldo ? "Indisponível" : formatBRL(saldo)} destaque />
            <Stat label="Saques em andamento" value={formatBRL(pendente)} />
            <Stat label="Já recebido via Pix" value={formatBRL(recebido)} />
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:py-10">
        <div>
          <SpecialWithdrawalNotice now={agora} showClosed />
          <div className="rounded-2xl border border-gold/40 bg-accent p-5 text-accent-foreground">
            <div className="flex gap-3"><Clock3 className="mt-0.5 size-5 shrink-0" /><div><p className="font-medium">Horário para solicitar</p><p className="mt-1 text-sm opacity-80">{horarioSaqueTexto(agora)}</p></div></div>
          </div>
          {limiteBloqueio && (
            <div role="alert" className="mt-4 rounded-2xl border border-destructive/40 bg-destructive/10 p-5 text-sm text-destructive">
              <p className="font-semibold">{limiteBloqueio === "pausado" ? "Saques temporariamente suspensos" : "Você já tem um saque em andamento"}</p>
              <p className="mt-1">{limiteBloqueio === "pausado" ? AVISO_SAQUES_PAUSADOS : AVISO_SAQUE_EM_ANDAMENTO}</p>
            </div>
          )}
          {!limiteBloqueio && (
            <div className="mt-4 rounded-2xl border bg-card p-4 text-sm text-muted-foreground">
              <p><strong className="text-foreground">Atenção:</strong> {AVISO_SAQUE_EM_ANDAMENTO}</p>
            </div>
          )}
          <form onSubmit={(e) => { e.preventDefault(); if (!erro && !confirmando && !limiteBloqueio) setConfirmando(true); }} className="mt-5 rounded-2xl border bg-card p-5 sm:p-6">
            <h2 className="text-2xl font-semibold">Solicitar saque</h2>
            {pedidoRegistrado && (
              <div role="status" className="mt-4 rounded-xl border border-success/30 bg-success/10 p-4 text-sm text-success">
                <p className="flex items-center gap-2 font-semibold"><CheckCircle2 className="size-4" /> Pedido de saque registrado com sucesso!</p>
                <p className="mt-1">Seu saque de {formatBRL(Number(pedidoRegistrado.amount))} foi registrado. Você receberá {formatBRL(Number(pedidoRegistrado.net_amount))} via Pix após a confirmação da Marvex Invest.</p>
                <p className="mt-1">Acompanhe o andamento no histórico de saques ao lado.</p>
              </div>
            )}
            {carregandoInvestimentos && <p role="status" className="mt-4 text-sm text-muted-foreground">Conferindo os planos e pagamentos da sua conta...</p>}
            {erroInvestimentos && <p role="alert" className="mt-4 text-sm text-destructive">Não foi possível conferir seus planos e pagamentos. Tente novamente; não podemos determinar o motivo do bloqueio sem essa consulta.</p>}
            {!carregandoInvestimentos && !erroInvestimentos && bloqueios.length > 0 && <div role="alert" className="mt-4 space-y-3 border-l-4 border-destructive bg-destructive/10 p-4 text-sm text-destructive"><p className="font-semibold">Por que sua conta não pode sacar</p>{bloqueios.map(motivo => <div key={motivo}><p className="font-semibold">{motivo === "horario_fechado" ? "Horário fechado" : motivo === "sem_compra_confirmada_14_11" ? motivoEspecial?.titulo : "Sem plano pago confirmado"}</p><p className="mt-1">{motivo === "horario_fechado" ? horarioSaqueTexto(agora) : motivo === "sem_compra_confirmada_14_11" ? motivoEspecial?.descricao : "Para solicitar um saque, é necessário ter um plano pago e confirmado. O plano grátis não libera saques."}</p></div>)}<p className="text-xs">Esta verificação considera somente os planos e pagamentos registrados na sua conta.</p></div>}
            <p className="mt-1 text-sm text-muted-foreground">Seu saldo soma check-in, códigos, prêmios da roleta e rendimentos liberados. Mínimo de {formatBRL(SAQUE_MINIMO)} e taxa de 14% sobre o valor solicitado.</p>
            {confirmando ? (
              <div className="mt-6 space-y-4" aria-live="polite">
                <div className="space-y-2 rounded-xl border border-gold/40 bg-accent p-4 text-sm text-accent-foreground">
                  <p className="font-semibold">Confira os dados antes de enviar</p>
                  <div className="flex justify-between gap-4"><span className="opacity-75">Tipo da chave Pix</span><span className="font-medium">{TIPOS_CHAVE_PIX.find((t) => t.valor === tipoChave)?.rotulo}</span></div>
                  <div className="flex justify-between gap-4"><span className="opacity-75">Chave Pix</span><span className="break-all text-right font-medium">{normalizarChavePix(tipoChave, chavePix)}</span></div>
                  <div className="flex justify-between gap-4 border-t border-gold/30 pt-2"><span className="opacity-75">Valor solicitado</span><span>{formatBRL(Number.isFinite(numero) ? numero : 0)}</span></div>
                  <div className="flex justify-between gap-4"><span className="opacity-75">Taxa (14%)</span><span>− {formatBRL(taxa)}</span></div>
                  <div className="flex justify-between gap-4 font-medium"><span>Você recebe</span><span>{formatBRL(Math.max(0, (Number.isFinite(numero) ? numero : 0) - taxa))}</span></div>
                </div>
                <p className="text-xs text-muted-foreground">O Pix será enviado para a chave acima. Se estiver errada, volte e corrija antes de confirmar.</p>
                {erroEnvio && (
                  <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
                    <p className="font-semibold">Não foi possível enviar seu pedido</p>
                    <p className="mt-1">{erroEnvio}</p>
                    <p className="mt-1">Seus dados continuam preenchidos. Verifique e toque em "Confirmar saque" para tentar novamente.</p>
                  </div>
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Button type="button" variant="outline" onClick={() => { setConfirmando(false); setErroEnvio(null); }} className="flex-1 rounded-full">Voltar e corrigir</Button>
                  <Button type="button" disabled={mut.isPending} onClick={confirmarSaque} className="flex-1 rounded-full">
                    <ArrowDownToLine className="size-4" /> {mut.isPending ? "Enviando pedido..." : "Confirmar saque"}
                  </Button>
                </div>
              </div>
            ) : (
            <>
            <label className="mt-6 block text-sm">
              <span className="text-muted-foreground">Valor do saque</span>
              <div className="mt-1 flex rounded-xl border bg-card focus-within:ring-2 focus-within:ring-ring"><span className="px-4 py-3 text-muted-foreground">R$</span><input aria-label="Valor do saque" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className="min-w-0 flex-1 rounded-r-xl bg-transparent py-3 pr-4 outline-none" /></div>
            </label>
            <label className="mt-4 block text-sm">
              <span className="text-muted-foreground">Tipo da sua chave Pix</span>
              <select aria-label="Tipo da chave Pix" value={tipoChave} onChange={(e) => setTipoChave(e.target.value as TipoChavePix)} className="mt-1 w-full rounded-xl border bg-card px-4 py-3 outline-none focus:ring-2 focus:ring-ring">
                {TIPOS_CHAVE_PIX.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
              </select>
            </label>
            <label className="mt-4 block text-sm">
              <span className="text-muted-foreground">Sua chave Pix para receber</span>
              <div className="relative mt-1"><KeyRound className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><input value={chavePix} onChange={(e) => setChavePix(e.target.value)} placeholder={TIPOS_CHAVE_PIX.find((t) => t.valor === tipoChave)?.placeholder} className="w-full rounded-xl border bg-card py-3 pl-11 pr-4 outline-none focus:ring-2 focus:ring-ring" /></div>
            </label>
            <div className="mt-5 space-y-2 rounded-xl bg-muted p-4 text-sm">
              <div className="flex justify-between gap-4"><span className="text-muted-foreground">Valor solicitado</span><span>{formatBRL(Number.isFinite(numero) ? numero : 0)}</span></div>
              <div className="flex justify-between gap-4"><span className="text-muted-foreground">Taxa (14%)</span><span>− {formatBRL(taxa)}</span></div>
              <div className="flex justify-between gap-4 border-t pt-2 font-medium"><span>Você recebe</span><span className="text-primary">{formatBRL(Math.max(0, (Number.isFinite(numero) ? numero : 0) - taxa))}</span></div>
            </div>
            {erro && !carregandoInvestimentos && !erroInvestimentos && !carregandoSaldo && !erroSaldo && bloqueios.length === 0 && <p role="alert" className="mt-4 text-sm text-destructive">{erro}</p>}
            <Button disabled={!!erro || !!limiteBloqueio || mut.isPending || carregandoSaldo || !!erroSaldo || !!erroInvestimentos || carregandoCheckins || carregandoSaques || carregandoRendimentos || carregandoInvestimentos} className="mt-5 w-full rounded-full">
              <ArrowDownToLine className="size-4" /> {mut.isPending ? "Solicitando..." : "Revisar e solicitar"}
            </Button>
            </>
            )}
            <p className="mt-3 text-center text-xs text-muted-foreground">O envio do Pix é confirmado manualmente pela Marvex Invest.</p>
          </form>
        </div>

        <div className="space-y-6">
        <section><h2 className="text-2xl font-semibold">Rendimentos diários</h2>{rendimentos.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nenhum rendimento lançado ainda.</p> : <ul className="mt-3 divide-y">{rendimentos.map((r) => <li key={r.id} className="flex justify-between gap-3 py-3 text-sm"><span>{new Date(`${r.earning_date}T12:00:00`).toLocaleDateString("pt-BR")}<span className="block text-xs text-muted-foreground">{rendimentoDisponivel(r, investimentos, agora) ? "Liberado" : "Disponível no fim do ciclo"}</span></span><strong>{formatBRL(Number(r.amount))}</strong></li>)}</ul>}</section>
        <div className="h-fit overflow-hidden rounded-2xl border bg-card">
          <div className="border-b p-5 sm:p-6"><h2 className="text-2xl font-semibold">Histórico de saques</h2><p className="mt-1 text-sm text-muted-foreground">Acompanhe cada solicitação e o valor líquido.</p></div>
          {carregandoSaques ? <p className="p-8 text-center text-muted-foreground">Carregando seus saques...</p> : saques.length === 0 ? (
            <div className="px-6 py-14 text-center"><CheckCircle2 className="mx-auto size-7 text-primary" /><p className="mt-3 font-medium">Nenhum saque solicitado</p><p className="mt-1 text-sm text-muted-foreground">Acumule pelo menos {formatBRL(SAQUE_MINIMO)} em bônus para começar.</p></div>
          ) : (
            <ul className="divide-y">
              {saques.map((s) => (
                <li key={s.id} id={`saque-${s.id}`} className={`p-5 ${pedidoRegistrado?.id === s.id ? "bg-gold/10 ring-2 ring-inset ring-gold/50" : ""}`}>
                  {pedidoRegistrado?.id === s.id && <p className="mb-2 inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-1 text-xs font-semibold text-gold"><CheckCircle2 className="size-3.5" /> Pedido recém-registrado</p>}
                  <div className="flex items-start justify-between gap-4"><div><p className="font-medium">{formatBRL(Number(s.amount))}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(s.requested_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${s.status === "pago" ? "bg-success/10 text-success" : s.status === "recusado" ? "bg-destructive/10 text-destructive" : "bg-accent text-accent-foreground"}`}>{statusLabel[s.status]}</span></div>
                  <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm"><span className="break-all text-muted-foreground">Pix: {s.pix_key}</span><span>Líquido: <strong>{formatBRL(Number(s.net_amount))}</strong></span></div>
                  {s.status === "recusado" && s.rejection_reason && <p className="mt-2 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">Motivo da recusa: {s.rejection_reason}</p>}
                  {s.status === "recusado" && <p className="mt-2 text-xs text-muted-foreground">O valor solicitado voltou para seu saldo disponível.</p>}
                  <WithdrawalReceipt withdrawal={s} />
                </li>
              ))}
            </ul>
          )}
        </div>
        </div>
      </section>
    </>
  );
}

function Stat({ label, value, destaque = false }: { label: string; value: string; destaque?: boolean }) {
  return <div className={`rounded-2xl border p-5 ${destaque ? "border-gold/40 bg-gold/10" : "border-ink-foreground/15 bg-ink-foreground/5"}`}><p className="text-sm opacity-70">{label}</p><p className="mt-2 font-display text-3xl font-semibold text-gold">{value}</p></div>;
}
