import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  ArrowDownToLine,
  LayoutDashboard,
  LockKeyhole,
  RefreshCw,
  Search,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { PLANOS, formatBRL, getPlano } from "@/lib/planos";
import { isAdmin, listAllInvestments, setInvestmentStatus } from "@/lib/investments.functions";
import { atualizarSaque, listarTodosSaques, saquesPausados, definirSaquesPausados } from "@/lib/saques.functions";
import { AVISO_SAQUES_PAUSADOS } from "@/lib/saques";
import { listarUsuarios, listarIndicacoesAdmin, listarSaldosAdmin } from "@/lib/perfis.functions";
import { supabase } from "@/integrations/supabase/client";
import { linkIndicacao } from "@/components/IndicacaoCard";
import { RendimentosAdmin } from "@/components/RendimentosAdmin";
import { CodigoDiaAdmin } from "@/components/CodigoDiaAdmin";
import { Button } from "@/components/ui/button";
import { planoExpirado, terminoPlano } from "@/lib/admin-investments";
import { depositosConfirmados as filtrarDepositosConfirmados, saquesPagos as filtrarSaquesPagos, totalDepositos as somarDepositos, totalSaquesPagos as somarSaquesPagos } from "@/lib/admin-totais";
import { WithdrawalReceipt } from "@/components/WithdrawalReceipt";
import { AdminAction } from "@/components/AdminAction";
import { listAccountActions } from "@/lib/admin-actions.functions";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Painel do administrador — Marvex Invest" },
      { name: "description", content: "Acompanhe aplicações, confirme pagamentos Pix e gerencie os saques dos clientes." },
      { property: "og:title", content: "Painel do administrador — Marvex Invest" },
      { property: "og:description", content: "Gestão de pagamentos e saques da Marvex Invest." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

type Aba = "pagamentos" | "saques" | "rendimentos" | "correcoes" | "expirados" | "planos" | "contas" | "codigo";
type FiltroStatus = "pendente" | "ativo" | "recusado" | "todos";
type FiltroSaque = "pendente" | "pago" | "recusado" | "todos";

const statusLabel: Record<string, string> = {
  pendente: "Aguardando",
  ativo: "Ativo",
  pago: "Pago",
  recusado: "Recusado",
};

function Admin() {
  const qc = useQueryClient();
  const checar = useServerFn(isAdmin);
  const listar = useServerFn(listAllInvestments);
  const listarSaques = useServerFn(listarTodosSaques);
  const atualizar = useServerFn(setInvestmentStatus);
  const mudarSaque = useServerFn(atualizarSaque);
  const [aba, setAba] = useState<Aba>("rendimentos");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<FiltroStatus>("pendente");
  const [filtroSaque, setFiltroSaque] = useState<FiltroSaque>("pendente");

  const { data: ok, isLoading } = useQuery({ queryKey: ["isAdmin"], queryFn: () => checar() });
  const {
    data: lista = [],
    isLoading: carregandoAplicacoes,
    isFetching: atualizandoAplicacoes,
    error: erroAplicacoes,
    refetch: recarregarAplicacoes,
  } = useQuery({ queryKey: ["todas"], queryFn: () => listar(), enabled: !!ok, refetchInterval: 30_000 });
  const {
    data: saques = [],
    isLoading: carregandoSaques,
    isFetching: atualizandoSaques,
    error: erroSaques,
    refetch: recarregarSaques,
  } = useQuery({ queryKey: ["saques-admin"], queryFn: () => listarSaques(), enabled: !!ok, refetchInterval: 30_000 });
  const pausadosFn = useServerFn(saquesPausados);
  const definirPausa = useServerFn(definirSaquesPausados);
  const { data: saquesPausadosFlag = false } = useQuery({ queryKey: ["saques-pausados"], queryFn: () => pausadosFn(), enabled: !!ok, refetchInterval: 30_000 });
  const mutPausa = useMutation({
    mutationFn: (pausado: boolean) => definirPausa({ data: { pausado } }),
    onSuccess: (pausado) => {
      qc.invalidateQueries({ queryKey: ["saques-pausados"] });
      toast.success(pausado ? "Saques suspensos para todos os clientes." : "Saques liberados novamente.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const alternarPausaSaques = () => {
    const alvo = !saquesPausadosFlag;
    const mensagem = alvo
      ? "Suspender TODOS os saques? Nenhum cliente conseguirá solicitar saque até você liberar. O aviso exibido será: " + AVISO_SAQUES_PAUSADOS
      : "Liberar os saques novamente para todos os clientes?";
    if (window.confirm(mensagem)) mutPausa.mutate(alvo);
  };

  const mut = useMutation({
    mutationFn: (v: { id: string; status: "ativo" | "recusado" }) => atualizar({ data: v }),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ["todas"] });
      toast.success(v.status === "ativo" ? "Pagamento confirmado e plano ativado." : "Pagamento recusado.");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const mutSaque = useMutation({
    mutationFn: (v: { id: string; status: "pago" | "recusado"; motivo?: string }) => mudarSaque({ data: v }),
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ["saques-admin"] });
      toast.success(v.status === "pago" ? "Saque marcado como pago." : "Saque recusado e valor liberado na carteira do cliente.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const pendentes = lista.filter((i) => i.status === "pendente" && !i.cancelled_at);
  const agora = new Date();
  const expirados = lista.filter((i) => planoExpirado(i, agora));
  const ativos = lista.filter((i) => i.status === "ativo" && !i.cancelled_at && !planoExpirado(i, agora));
  const saquesPendentes = saques.filter((s) => s.status === "pendente");
  const valorPendente = pendentes.reduce((s, i) => s + Number(i.amount), 0);
  const totalAtivo = ativos.reduce((s, i) => s + Number(i.amount), 0);
  const totalSaquesPendente = saquesPendentes.reduce((s, item) => s + Number(item.net_amount), 0);
  const depositosConfirmados = filtrarDepositosConfirmados(lista);
  const totalDepositos = somarDepositos(lista);
  const saquesPagos = filtrarSaquesPagos(saques);
  const totalSaquesPagos = somarSaquesPagos(saques);
  const clientes = new Set([...lista.map((i) => i.user_id), ...saques.map((s) => s.user_id)]).size;

  const aplicacoesFiltradas = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return lista.filter((i) => {
      if (aba === "expirados" ? !planoExpirado(i, agora) : planoExpirado(i, agora)) return false;
      if (aba !== "expirados" && filtro !== "todos" && i.status !== filtro) return false;
      if (!termo) return true;
      const plano = getPlano(i.plan_id)?.nome ?? i.plan_id;
      return `${i.user_email ?? ""} ${i.user_id} ${plano}`.toLocaleLowerCase("pt-BR").includes(termo);
    });
  }, [busca, filtro, lista, aba]);

  const saquesFiltrados = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    return saques.filter((s) => {
      if (filtroSaque !== "todos" && s.status !== filtroSaque) return false;
      if (!termo) return true;
      return `${s.user_email ?? ""} ${s.user_id} ${s.pix_key}`.toLocaleLowerCase("pt-BR").includes(termo);
    });
  }, [saques, filtroSaque, busca]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-5">
        <div className="text-center">
          <RefreshCw className="mx-auto size-6 animate-spin text-primary" />
          <p className="mt-3 text-muted-foreground">Abrindo seu painel...</p>
        </div>
      </div>
    );
  }

  if (!ok) {
    return (
      <section className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-5 py-16 text-center">
        <span className="rounded-full bg-muted p-4"><LockKeyhole className="size-7 text-primary" /></span>
        <h1 className="mt-6 text-3xl font-semibold">Acesso restrito</h1>
        <p className="mt-3 text-muted-foreground">Este painel está disponível somente para a conta de administrador.</p>
        <Link to="/carteira" search={{ plano: undefined }} className="mt-6 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground">
          Voltar para minha carteira
        </Link>
      </section>
    );
  }

  const carregando = carregandoAplicacoes || carregandoSaques;
  const atualizando = atualizandoAplicacoes || atualizandoSaques;

  return (
    <>
      <section className="bg-ink text-ink-foreground">
        <div className="mx-auto max-w-6xl px-5 py-10 sm:py-12">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <div>
              <Link to="/carteira" search={{ plano: undefined }} className="inline-flex items-center gap-2 text-sm opacity-70 transition-opacity hover:opacity-100">
                <ArrowLeft className="size-4" /> Minha carteira
              </Link>
              <div className="mt-6 flex items-center gap-3">
                <span className="rounded-xl bg-gold/15 p-2.5 text-gold"><LayoutDashboard className="size-6" /></span>
                <p className="text-sm font-medium uppercase tracking-[0.2em] text-gold">Área administrativa</p>
              </div>
              <h1 className="mt-3 text-4xl font-semibold sm:text-5xl">Painel do administrador</h1>
              <p className="mt-3 max-w-2xl text-sm opacity-75 sm:text-base">
                Confirme pagamentos Pix, acompanhe as aplicações e organize os saques dos clientes.
              </p>
            </div>
            <button
              onClick={() => { void recarregarAplicacoes(); void recarregarSaques(); }}
              disabled={atualizando}
              className="inline-flex items-center gap-2 rounded-full border border-ink-foreground/25 px-4 py-2.5 text-sm font-medium transition hover:bg-ink-foreground/10 disabled:opacity-60"
            >
              <RefreshCw className={`size-4 ${atualizando ? "animate-spin" : ""}`} /> Atualizar dados
            </button>
          </div>

          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat icon={<CircleDollarSign className="size-5" />} label="Total de depósitos recebidos" value={formatBRL(totalDepositos)} detail={`${depositosConfirmados.length} depósito(s) confirmado(s)`} destaque />
            <Stat icon={<ArrowDownToLine className="size-5" />} label="Total pago em saques" value={formatBRL(totalSaquesPagos)} detail={`${saquesPagos.length} saque(s) pago(s) · valor líquido`} />
            <Stat icon={<Clock3 className="size-5" />} label="Pix aguardando" value={formatBRL(valorPendente)} detail={`${pendentes.length} pagamento(s)`} destaque />
            <Stat icon={<WalletCards className="size-5" />} label="Total em planos ativos" value={formatBRL(totalAtivo)} detail={`${ativos.length} aplicação(ões)`} />
            <Stat icon={<ArrowDownToLine className="size-5" />} label="Saques aguardando" value={formatBRL(totalSaquesPendente)} detail={`${saquesPendentes.length} saque(s) · valor líquido`} />
            <Stat icon={<UsersRound className="size-5" />} label="Clientes com atividade" value={String(clientes)} detail="contas no painel" />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-8 sm:py-10">
        {(erroAplicacoes || erroSaques) && (
          <div className="mb-6 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
            Não foi possível carregar todos os dados. Clique em “Atualizar dados” para tentar novamente.
          </div>
        )}

        <div className="flex flex-col gap-4 border-b sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 max-w-full flex-wrap gap-1" role="tablist" aria-label="Seções do painel">
            <TabButton active={aba === "rendimentos"} onClick={() => { setAba("rendimentos"); setBusca(""); }} icon={<CircleDollarSign className="size-4" />} label="Rendimentos" count={ativos.length} />
            <TabButton active={aba === "correcoes"} onClick={() => { setAba("correcoes"); setBusca(""); }} icon={<RefreshCw className="size-4" />} label="Corrigir saldos" />
            <TabButton active={aba === "planos"} onClick={() => { setAba("planos"); setBusca(""); }} icon={<WalletCards className="size-4" />} label="Planos" />
            <TabButton active={aba === "contas"} onClick={() => { setAba("contas"); setBusca(""); }} icon={<UsersRound className="size-4" />} label="Contas e banimentos" />
            <TabButton active={aba === "pagamentos"} onClick={() => { setAba("pagamentos"); setBusca(""); }} icon={<CircleDollarSign className="size-4" />} label="Pagamentos" count={pendentes.length} />
            <TabButton active={aba === "saques"} onClick={() => { setAba("saques"); setBusca(""); }} icon={<ArrowDownToLine className="size-4" />} label="Saques" count={saquesPendentes.length} />
            <TabButton active={aba === "expirados"} onClick={() => { setAba("expirados"); setBusca(""); }} icon={<Clock3 className="size-4" />} label="Expirados" count={expirados.length} />
            <TabButton active={aba === "codigo"} onClick={() => { setAba("codigo"); setBusca(""); }} icon={<CheckCircle2 className="size-4" />} label="Código do dia" />
          </div>
          {(aba === "pagamentos" || aba === "saques" || aba === "expirados") && <label className="relative mb-3 block shrink-0 sm:w-72">
            <span className="sr-only">Buscar por cliente ou plano</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar cliente ou plano"
              className="w-full rounded-full border bg-card py-2.5 pl-10 pr-4 text-sm outline-none transition focus:ring-2 focus:ring-ring"
            />
          </label>}
        </div>

        {aba === "contas" ? <UsuariosAdmin /> : aba === "codigo" ? <div className="pt-6"><CodigoDiaAdmin /></div> : aba === "planos" ? (
          <div className="py-6">
            <h2 className="mb-4 text-2xl font-semibold">Planos dos clientes</h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{PLANOS.map(p => <Button key={p.id} asChild variant="outline" className="h-auto min-h-12 justify-start whitespace-normal py-3 text-left"><Link to="/admin-planos/$planId" params={{ planId: p.id }}><WalletCards className="shrink-0" />{p.nome}</Link></Button>)}</div>
          </div>
        ) : carregando ? (
          <p className="py-16 text-center text-muted-foreground">Carregando os dados do painel...</p>
        ) : aba === "rendimentos" || aba === "correcoes" ? <RendimentosAdmin key={aba} mode={aba === "correcoes" ? "corrections" : "earnings"} /> : aba === "pagamentos" || aba === "expirados" ? (
          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="overflow-hidden rounded-2xl border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5">
                <div>
                  <h2 className="text-2xl font-semibold">{aba === "expirados" ? "Planos expirados" : "Aplicações"}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{aba === "expirados" ? "Planos com o prazo concluído." : "Confirme somente depois de conferir o Pix recebido."}</p>
                </div>
                {aba !== "expirados" && <select value={filtro} onChange={(e) => setFiltro(e.target.value as FiltroStatus)} className="rounded-full border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" aria-label="Filtrar por situação">
                  <option value="pendente">Aguardando</option>
                  <option value="ativo">Ativos</option>
                  <option value="recusado">Recusados</option>
                  <option value="todos">Todos</option>
                </select>}
              </div>
              <ul className="divide-y">
                {aplicacoesFiltradas.map((i) => {
                  const plano = getPlano(i.plan_id);
                  const ocupado = mut.isPending && mut.variables?.id === i.id;
                  return (
                    <li key={i.id} className="p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{i.user_email ?? "Cliente sem e-mail"}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{plano?.nome ?? i.plan_id}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{new Date(i.created_at).toLocaleString("pt-BR")}</p>
                          {aba === "expirados" && <p className="mt-1 text-xs text-muted-foreground">Encerrado em {terminoPlano(i)?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>}
                        </div>
                        <div className="text-right">
                          <p className="font-display text-2xl font-semibold text-primary">{formatBRL(Number(i.amount))}</p>
                          <StatusBadge status={i.cancelled_at ? "Cancelado" : aba === "expirados" ? "Expirado" : i.status} />
                        </div>
                      </div>
                      {i.cancelled_at && <p className="mt-2 text-sm text-destructive">Cancelado: {i.cancellation_reason} · {new Date(i.cancelled_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p>}
                      {!i.cancelled_at && (i.status === "ativo" || i.status === "pendente") && <div className="mt-3"><AdminAction investmentId={i.id} label={`${i.user_email ?? i.user_id} · ${plano?.nome ?? i.plan_id} · ${formatBRL(Number(i.amount))}`} /></div>}
                      {i.status === "pendente" && !i.cancelled_at && (
                        <div className="mt-4 flex flex-wrap gap-2 sm:justify-end">
                          <button
                            onClick={() => mut.mutate({ id: i.id, status: "ativo" })}
                            disabled={ocupado}
                            className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
                          >
                            <Check className="size-4" /> {ocupado ? "Salvando..." : "Confirmar pagamento"}
                          </button>
                          <button
                            onClick={() => { if (window.confirm("Recusar este pagamento?")) mut.mutate({ id: i.id, status: "recusado" }); }}
                            disabled={ocupado}
                            className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition hover:bg-muted disabled:opacity-60"
                          >
                            <X className="size-4" /> Recusar
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
                {aplicacoesFiltradas.length === 0 && (
                  <li className="px-5 py-14 text-center">
                    <CheckCircle2 className="mx-auto size-7 text-success" />
                    <p className="mt-3 font-medium">Nada por aqui</p>
                    <p className="mt-1 text-sm text-muted-foreground">Nenhuma aplicação corresponde a esta busca ou filtro.</p>
                  </li>
                )}
              </ul>
            </div>
            <ResumoPlanos lista={ativos} />
          </div>
        ) : (
          <div className="mt-6 overflow-hidden rounded-2xl border bg-card">
            <div className={`flex flex-wrap items-center justify-between gap-3 border-b p-4 sm:p-5 ${saquesPausadosFlag ? "bg-destructive/10" : ""}`}>
              <div>
                <h2 className="text-2xl font-semibold">Saques</h2>
                <p className="mt-1 text-xs text-muted-foreground">Envie o valor líquido por Pix e depois marque como pago.</p>
                {saquesPausadosFlag && <p role="status" className="mt-2 text-sm font-medium text-destructive">Saques suspensos: {AVISO_SAQUES_PAUSADOS}</p>}
              </div>
              <Button type="button" variant={saquesPausadosFlag ? "default" : "destructive"} disabled={mutPausa.isPending} onClick={alternarPausaSaques} className="rounded-full">
                <LockKeyhole className="size-4" /> {mutPausa.isPending ? "Aplicando..." : saquesPausadosFlag ? "Liberar saques" : "Suspender saques"}
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 border-b p-4 sm:p-5">
              <select value={filtroSaque} onChange={(e) => setFiltroSaque(e.target.value as FiltroSaque)} className="rounded-full border bg-card px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" aria-label="Filtrar saques">
                <option value="pendente">Aguardando</option>
                <option value="pago">Pagos</option>
                <option value="recusado">Recusados</option>
                <option value="todos">Todos</option>
              </select>
            </div>
            <ul className="divide-y">
              {saquesFiltrados.map((s) => {
                const ocupado = mutSaque.isPending && mutSaque.variables?.id === s.id;
                return (
                  <li key={s.id} className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{s.user_email ?? "Cliente sem e-mail"}</p>
                        <p className="mt-1 break-all text-sm text-muted-foreground">Chave Pix: {s.pix_key}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{new Date(s.requested_at).toLocaleString("pt-BR")} · solicitado {formatBRL(Number(s.amount))} · taxa {formatBRL(Number(s.fee))}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-display text-2xl font-semibold text-primary">{formatBRL(Number(s.net_amount))}</p>
                        <StatusBadge status={s.status} />
                      </div>
                    </div>
                    {s.status === "recusado" && s.rejection_reason && (
                      <p className="mt-3 rounded-xl bg-destructive/10 p-3 text-sm text-destructive">Motivo: {s.rejection_reason}</p>
                    )}
                    <WithdrawalReceipt withdrawal={s} admin />
                    {s.status === "pendente" && (
                      <div className="mt-4 flex flex-wrap gap-2 sm:justify-end">
                        <button onClick={() => mutSaque.mutate({ id: s.id, status: "pago" })} disabled={ocupado} className="inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60">
                          <Check className="size-4" /> {ocupado ? "Salvando..." : "Marcar como pago"}
                        </button>
                        <button onClick={() => { const motivo = window.prompt("Motivo da recusa (o cliente verá esta mensagem). Deixe em branco se não quiser informar:"); if (motivo !== null) mutSaque.mutate({ id: s.id, status: "recusado", motivo: motivo.slice(0, 300) }); }} disabled={ocupado} className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm font-medium transition hover:bg-muted disabled:opacity-60">
                          <X className="size-4" /> Recusar
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
              {saquesFiltrados.length === 0 && (
                <li className="px-5 py-14 text-center">
                  <CheckCircle2 className="mx-auto size-7 text-success" />
                  <p className="mt-3 font-medium">Nenhum saque por aqui</p>
                  <p className="mt-1 text-sm text-muted-foreground">Nenhum saque corresponde a esta busca ou filtro.</p>
                </li>
              )}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}

function UsuariosAdmin() {
  const qc = useQueryClient();
  const listar = useServerFn(listarUsuarios);
  const listarGiros = useServerFn(listarIndicacoesAdmin);
  const listarSaldos = useServerFn(listarSaldosAdmin);
  const actionsFn = useServerFn(listAccountActions);
  const { data: accountData, error: accountError } = useQuery({ queryKey: ["account-actions"], queryFn: () => actionsFn() });
  const { data: saldos = [], error: erroSaldos, isLoading: carregandoSaldos, isFetching: atualizandoSaldos, dataUpdatedAt, refetch: atualizarSaldos } = useQuery({ queryKey: ["saldos-admin"], queryFn: () => listarSaldos(), refetchInterval: 30_000 });
  const saldoPorId = new Map(saldos.map(s => [s.user_id, Number(s.balance)]));
  useEffect(() => {
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (disposed || !data.session) return;
      channel = supabase.channel(`admin-balances:${data.session.user.id}`, { config: { private: true } });
      channel.on("broadcast", { event: "balance-changed" }, () => {
        void qc.invalidateQueries({ queryKey: ["saldos-admin"] });
        void qc.invalidateQueries({ queryKey: ["usuarios-admin"] });
      });
      await supabase.realtime.setAuth();
      if (!disposed) channel.subscribe(status => {
        if (status === "SUBSCRIBED") void qc.invalidateQueries({ queryKey: ["saldos-admin"] });
      });
    }).catch(() => { /* Periodic refresh covers reconnects and time-based releases. */ });
    return () => { disposed = true; if (channel) void supabase.removeChannel(channel); };
  }, [qc]);
  const [buscaCliente, setBuscaCliente] = useState("");
  const { data: usuarios = [], isLoading, error } = useQuery({ queryKey: ["usuarios-admin"], queryFn: () => listar() });
  const { data: giros = [], error: erroGiros } = useQuery({ queryKey: ["giros-admin"], queryFn: () => listarGiros(), refetchInterval: 30_000 });
  const porId = new Map(usuarios.map((u) => [u.user_id, u]));
  return (
    <div className="mt-6">
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <UsersRound className="size-5 text-primary" />
        <h2 className="text-2xl font-semibold">Contas e banimentos ({usuarios.length})</h2>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-4">
        <p className="text-xs text-muted-foreground">{dataUpdatedAt ? `Saldos atualizados às ${new Date(dataUpdatedAt).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" })} · Brasília` : "Carregando saldos..."}</p>
        <Button variant="ghost" size="icon" aria-label="Atualizar saldos" title="Atualizar saldos" disabled={atualizandoSaldos} onClick={() => void atualizarSaldos()}><RefreshCw className={`size-4 ${atualizandoSaldos ? "animate-spin" : ""}`} /></Button>
      </div>
      {erroSaldos && <p role="alert" className="px-5 pt-3 text-sm text-destructive">Não foi possível atualizar os saldos. Tente novamente.</p>}
      <div className="px-5 py-4"><input aria-label="Buscar usuário" placeholder="Buscar e-mail ou ID" value={buscaCliente} onChange={(e) => setBuscaCliente(e.target.value)} className="w-full rounded-lg border bg-background p-3 text-sm" /></div>
      {(error || erroGiros || accountError) && <p role="alert" className="px-5 pb-4 text-sm text-destructive">Não foi possível carregar todos os clientes, bloqueios e giros.</p>}
      {isLoading && <p className="px-5 pb-4 text-sm text-muted-foreground">Carregando clientes...</p>}
      <ul className="divide-y">
        {usuarios.filter((u) => `${u.email ?? ""} ${u.code}`.toLowerCase().includes(buscaCliente.toLowerCase())).map((u) => {
          const link = linkIndicacao(u.code);
          const convidados = usuarios.filter((x) => x.referred_by === u.user_id);
          const indicados = convidados.length;
          const girosCliente = giros.filter((g) => g.user_id === u.user_id);
          const indicador = u.referred_by ? porId.get(u.referred_by) : undefined;
          return (
            <li key={u.user_id} className="space-y-2 px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium break-all">{u.email ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">
                    ID <strong className="text-foreground">{u.code}</strong> · {indicados} indicado(s)
                    {indicador ? ` · indicado por ${indicador.code}` : ""} · desde {new Date(u.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(link).then(() => toast.success("Link copiado"))}>Copiar link de indicação</Button>
              </div>
              <p className="text-sm text-primary">{girosCliente.length} giros concedidos · {girosCliente.filter((g) => !g.spun_at).length} disponíveis · {girosCliente.filter((g) => g.spun_at).length} usados · prêmios {formatBRL(girosCliente.reduce((s, g) => s + Number(g.amount ?? 0), 0))}</p>
              <p className="text-sm font-semibold text-primary" aria-label={`Saldo do cliente ${u.code}`}>Saldo disponível para saque: <span className="whitespace-nowrap tabular-nums">{carregandoSaldos ? "Carregando..." : saldoPorId.has(u.user_id) ? formatBRL(saldoPorId.get(u.user_id) ?? 0) : "Indisponível"}</span></p>
              <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">Indicados ({indicados})</summary><ul className="mt-2 divide-y">{convidados.map((c) => <li key={c.user_id} className="flex flex-wrap justify-between gap-2 py-2"><span className="break-all">{c.email ?? c.code} · ID {c.code}</span><span className="text-muted-foreground">{girosCliente.some((g) => g.referred_user_id === c.user_id) ? "Ativou plano pago · giro concedido" : "Sem giro concedido"}</span></li>)}{indicados === 0 && <li className="py-2 text-muted-foreground">Nenhum indicado.</li>}</ul></details>
              <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">Histórico de giros</summary><ul className="mt-2 divide-y">{girosCliente.map((g) => <li key={g.id} className="flex flex-wrap justify-between gap-2 py-2"><span className="break-all">Indicado: {porId.get(g.referred_user_id)?.email ?? g.referred_user_id}</span><span>{g.spun_at ? `${formatBRL(Number(g.amount))} · ${new Date(g.spun_at).toLocaleDateString("pt-BR")}` : "Disponível"}</span></li>)}</ul></details>
              <code className="block break-all rounded-lg bg-muted px-3 py-2 text-xs">{link}</code>
              {accountData && <div className="flex flex-wrap items-center gap-3"><AdminAction userId={u.user_id} banned={accountData.bans.some(b => b.user_id === u.user_id)} label={`${u.email ?? "Cliente"} · ID ${u.code}`} />{accountData.bans.filter(b => b.user_id === u.user_id).map(b => <p key={b.user_id} className="break-words text-sm text-destructive">Conta banida: {b.reason}</p>)}</div>}
              <details className="text-sm"><summary className="cursor-pointer text-muted-foreground">Histórico de decisões</summary><ul className="mt-2 space-y-2">{accountData?.actions.filter(a => a.user_id === u.user_id).map(a => <li key={a.id} className="break-words">{a.action === "ban" ? "Banimento" : a.action === "unban" ? "Conta liberada" : "Plano cancelado"} · {new Date(a.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} · {a.reason}{a.investment_id ? ` · Plano ${a.investment_id.slice(0, 8)}` : ""} · ADM {porId.get(a.performed_by)?.code ?? a.performed_by.slice(0, 8)}</li>)}</ul></details>
            </li>
          );
        })}
        {usuarios.length === 0 && <li className="px-5 py-10 text-center text-sm text-muted-foreground">Nenhum usuário cadastrado ainda.</li>}
      </ul>
    </div>
  );
}

function Stat({ icon, label, value, detail, destaque = false }: { icon: React.ReactNode; label: string; value: string; detail: string; destaque?: boolean }) {
  return (
    <div className={`rounded-2xl border p-5 ${destaque ? "border-gold/40 bg-gold/10" : "border-ink-foreground/15 bg-ink-foreground/5"}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm opacity-75">{label}</p>
        <span className="text-gold">{icon}</span>
      </div>
      <p className="mt-4 font-display text-3xl font-semibold text-gold">{value}</p>
      <p className="mt-1 text-xs opacity-65">{detail}</p>
    </div>
  );
}

function TabButton({ active, onClick, icon, label, count }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string; count?: number }) {
  return (
    <Button
      variant="ghost"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`h-auto shrink-0 gap-2 rounded-none border-b-2 px-3 py-3 text-sm font-medium transition sm:px-4 ${active ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
    >
      {icon} {label}
      {count !== undefined && <span className={`rounded-full px-2 py-0.5 text-xs ${active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{count}</span>}
    </Button>
  );
}

function StatusBadge({ status }: { status: string }) {
  const estilo = status === "ativo" || status === "pago" ? "bg-success/10 text-success" : status === "recusado" ? "bg-destructive/10 text-destructive" : "bg-accent text-accent-foreground";
  return <span className={`mt-1 inline-block rounded-full px-2.5 py-1 text-xs font-medium ${estilo}`}>{statusLabel[status] ?? status}</span>;
}

function ResumoPlanos({ lista }: { lista: Array<{ plan_id: string; amount: number; status: string }> }) {
  const ativos = lista.filter((i) => i.status === "ativo");
  const maiorTotal = Math.max(...PLANOS.map((p) => ativos.filter((i) => i.plan_id === p.id).reduce((s, i) => s + Number(i.amount), 0)), 1);
  return (
    <aside className="h-fit rounded-2xl border bg-card p-5">
      <h2 className="text-2xl font-semibold">Planos ativos</h2>
      <p className="mt-1 text-xs text-muted-foreground">Valores confirmados por plano.</p>
      <div className="mt-6 space-y-5">
        {PLANOS.map((p) => {
          const aplicacoes = ativos.filter((i) => i.plan_id === p.id);
          const total = aplicacoes.reduce((s, i) => s + Number(i.amount), 0);
          return (
            <div key={p.id}>
              <div className="flex items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-medium">{p.nome.replace("Plano ", "")}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{aplicacoes.length} aplicação(ões)</p>
                </div>
                <p className="whitespace-nowrap text-xs font-medium">{formatBRL(total)}</p>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${Math.max(total > 0 ? 4 : 0, (total / maiorTotal) * 100)}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
