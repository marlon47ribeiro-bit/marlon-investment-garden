import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { toast } from "sonner";
import { PLANOS, PIX_CHAVE, PIX_CIDADE, PIX_NOME, cicloDias, dataLiberacao, formatBRL, formatPct, getPlano, simularRendimento, validarAplicacao } from "@/lib/planos";
import { gerarPixCopiaECola, identificadorPix } from "@/lib/pix";
import { createInvestment, isAdmin, listMyInvestments } from "@/lib/investments.functions";
import { CheckinCard } from "@/components/CheckinCard";
import { IndicacaoCard } from "@/components/IndicacaoCard";
import { listarMeusSaques, resgatarInvestimento } from "@/lib/saques.functions";
import { Button } from "@/components/ui/button";
import { ativarPlanoGratis, listarMeusRendimentos } from "@/lib/rendimentos.functions";
import { taxaResgatePlano } from "@/lib/rendimentos";
import { saqueDentroDoHorario, horarioSaqueTexto, elegivelSaqueEspecial, RESTRICAO_SAQUE_ESPECIAL } from "@/lib/saques";
import { investmentTerms } from "@/lib/investment-contract";
import { planoExpirado } from "@/lib/admin-investments";
import { SpecialWithdrawalNotice } from "@/components/SpecialWithdrawalNotice";
import { useWithdrawalClock } from "@/hooks/use-withdrawal-clock";
import { dataPagamento, horarioPagamento } from "@/lib/withdrawal-banner";
import { WalletEarnings } from "@/components/WalletEarnings";

export const Route = createFileRoute("/_authenticated/carteira")({
  validateSearch: (s: Record<string, unknown>): { plano?: string | undefined } => ({ plano: typeof s["plano"] === "string" ? s["plano"] : undefined }),
  head: () => ({
    meta: [
      { title: "Minha carteira — Marvex Invest" },
      { name: "description", content: "Faça novas aplicações via Pix e acompanhe seus planos." },
      { property: "og:title", content: "Minha carteira — Marvex Invest" },
      { property: "og:description", content: "Suas aplicações e simulações." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Carteira,
});

const statusLabel: Record<string, string> = { pendente: "Aguardando confirmação", ativo: "Ativo", recusado: "Recusado" };

function Carteira() {
  const search = Route.useSearch();
  const agora = useWithdrawalClock();
  const qc = useQueryClient();
  const listar = useServerFn(listMyInvestments);
  const criar = useServerFn(createInvestment);
  const admin = useServerFn(isAdmin);
  const { data: lista = [] } = useQuery({ queryKey: ["minhas"], queryFn: () => listar() });
  const { data: souAdmin } = useQuery({ queryKey: ["isAdmin"], queryFn: () => admin() });
  const ativar = useServerFn(ativarPlanoGratis);
  const rendimentosFn = useServerFn(listarMeusRendimentos);
  const { data: rendimentos = [] } = useQuery({ queryKey: ["meus-rendimentos"], queryFn: () => rendimentosFn() });
  const gratisMut = useMutation({ mutationFn: () => ativar(), onSuccess: () => { qc.invalidateQueries({ queryKey: ["minhas"] }); toast.success("Plano grátis ativado por 3 dias."); }, onError: (e: Error) => toast.error(e.message) });

  const listarSaques = useServerFn(listarMeusSaques);
  const resgatar = useServerFn(resgatarInvestimento);
  const { data: saques = [] } = useQuery({ queryKey: ["meusSaques"], queryFn: () => listarSaques() });
  const resgateMut = useMutation({
    mutationFn: (investmentId: string) => {
      if (!elegivelSaqueEspecial(lista, new Date())) throw new Error(RESTRICAO_SAQUE_ESPECIAL);
      if (!saqueDentroDoHorario(new Date())) throw new Error(horarioSaqueTexto(new Date()));
      const chave = window.prompt("Informe sua chave Pix para receber o resgate:")?.trim();
      if (!chave) throw new Error("Resgate cancelado: informe a chave Pix.");
      return resgatar({ data: { investmentId, pixKey: chave } });
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["meusSaques"] }); toast.success("Resgate solicitado."); },
    onError: (e: Error) => toast.error(e.message),
  });
  const [planoId, setPlanoId] = useState<string>(search.plano && getPlano(search.plano) ? search.plano : "ciclo-7");
  const [valor, setValor] = useState("100");
  const [pix, setPix] = useState<{ valor: number; txid: string } | null>(null);
  const plano = getPlano(planoId);
  const v = plano?.min === plano?.max ? plano?.min ?? 0 : Number(valor.replace(",", "."));
  const erro = validarAplicacao(planoId, v);
  const pixCode = pix ? gerarPixCopiaECola({ chave: PIX_CHAVE, valor: pix.valor, nome: PIX_NOME, cidade: PIX_CIDADE, txid: pix.txid }) : "";

  const mut = useMutation({
    mutationFn: () => criar({ data: { planId: planoId, amount: v } }),
    onSuccess: (aplicacao) => { setPix({ valor: v, txid: identificadorPix(aplicacao.id) }); qc.invalidateQueries({ queryKey: ["minhas"] }); toast.success("Aplicação registrada. Pague o Pix para ativar."); },
    onError: (e: Error) => toast.error(e.message),
  });

  const ativos = lista.filter((i) => i.status === "ativo" && !i.cancelled_at && !planoExpirado(i, agora));
  const total = ativos.reduce((s, i) => s + Number(i.amount), 0);
  if (!plano) return null;

  return (
    <section className="mx-auto max-w-6xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">Carteira</p>
          <h1 className="mt-2 text-4xl font-semibold">Seus investimentos</h1>
        </div>
        {souAdmin && <Link to="/admin" className="rounded-full border px-4 py-2 text-sm hover:bg-muted">Painel do administrador</Link>}
      </div>

      <div className="mt-8"><IndicacaoCard /></div>
      <SpecialWithdrawalNotice now={agora} />
      <div className="mt-8"><CheckinCard /></div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Stat label="Total ativo" value={formatBRL(total)} />
        <Stat label="Aplicações ativas" value={String(ativos.length)} />
        <Stat label="Aguardando Pix" value={String(lista.filter((i) => i.status === "pendente").length)} />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div className="rounded-2xl border bg-card p-6">
          <h2 className="text-2xl font-semibold">Nova aplicação</h2>
          <label className="mt-4 block text-sm">Plano<select aria-label="Plano" value={planoId} onChange={(e) => { const p = getPlano(e.target.value); setPlanoId(e.target.value); setValor(String(p?.min ?? 0)); setPix(null); }} className="mt-1 w-full rounded-xl border bg-card px-4 py-3">{PLANOS.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
          {plano.gratis ? <div className="mt-5 space-y-4"><p className="text-sm text-muted-foreground">3 dias grátis. Os rendimentos são lançados diariamente pelo administrador. O saque exige um plano pago e confirmado.</p><Button disabled={gratisMut.isPending || lista.some((i) => i.plan_id === "gratis-3")} onClick={() => gratisMut.mutate()}>{lista.some((i) => i.plan_id === "gratis-3") ? "Plano grátis já utilizado" : gratisMut.isPending ? "Ativando..." : "Ativar plano grátis"}</Button></div> : <>
          {pix ? (
            <div className="mt-6 text-center">
              <p className="text-muted-foreground">Pague {formatBRL(pix.valor)} via Pix</p>
              <div className="mx-auto mt-4 inline-block rounded-xl bg-card p-4 ring-1 ring-border">
                <QRCodeSVG value={pixCode} size={180} />
              </div>
              <p className="mt-4 text-sm">Chave Pix (e-mail): <strong className="break-all">{PIX_CHAVE}</strong></p>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <button onClick={() => navigator.clipboard.writeText(pixCode).then(() => toast.success("Código Pix copiado"))} className="rounded-full bg-primary px-4 py-2 text-sm text-primary-foreground hover:bg-primary/90">Copiar Pix Copia e Cola</button>
                <button onClick={() => navigator.clipboard.writeText(PIX_CHAVE).then(() => toast.success("Chave copiada"))} className="rounded-full border px-4 py-2 text-sm hover:bg-muted">Copiar chave</button>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">O pagamento é conferido manualmente. Seu plano fica ativo depois da confirmação.</p>
              <button onClick={() => setPix(null)} className="mt-6 text-sm text-primary underline">Fazer outra aplicação</button>
            </div>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (!erro) mut.mutate(); }} className="mt-6 space-y-4">
              <label className="block text-sm">
                <span className="text-muted-foreground">Valor da aplicação</span>
                <input inputMode="decimal" readOnly={plano.min === plano.max} value={plano.min === plano.max ? String(plano.min) : valor} onChange={(e) => setValor(e.target.value)} className="mt-1 w-full rounded-xl border bg-card px-4 py-3" />
              </label>
              {erro ? <p className="text-sm text-destructive">{erro}</p> : (
                <p className="rounded-xl bg-muted p-3 text-sm">Rendimento simulado em {plano.liquidezDias} dias: <strong>{formatBRL(simularRendimento(v, plano.taxaAnual, plano.liquidezDias))}</strong></p>
              )}
              <button disabled={!!erro || mut.isPending} className="w-full rounded-full bg-primary px-4 py-3 font-medium text-primary-foreground disabled:opacity-60">
                {mut.isPending ? "Registrando..." : "Gerar Pix"}
              </button>
            </form>
          )}
          </>}
        </div>

        <div className="rounded-2xl border bg-card p-6">
          <h2 className="text-2xl font-semibold">Histórico</h2>
          {lista.length === 0 ? <p className="mt-6 text-muted-foreground">Você ainda não tem aplicações.</p> : (
            <ul className="mt-4 divide-y">
              {lista.map((i) => {
                const p = investmentTerms(i);
                const vencido = planoExpirado(i, agora);
                const termino = p && i.confirmed_at ? new Date(new Date(i.confirmed_at).getTime() + p.liquidezDias * 86_400_000) : null;
                const terminoISO = termino && !Number.isNaN(termino.getTime()) ? termino.toISOString() : null;
                return (
                  <li key={i.id} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-4">
                    <div className="min-w-0 break-words">
                      <p className="font-medium">{p?.nome ?? i.plan_id}</p>
                      {p && <p className="text-xs text-muted-foreground">Prazo contratado: {p.liquidezDias} dias · {formatPct(p.taxaAnual)}</p>}
                      {terminoISO ? <p className="mt-1 text-xs text-muted-foreground">Vencimento: <time dateTime={terminoISO}>{dataPagamento(terminoISO)} às {horarioPagamento(terminoISO)}</time><span className="block">Horário de Brasília</span></p> : <p className="mt-1 text-xs text-muted-foreground">Vencimento definido após a confirmação</p>}
                      <p className="text-xs text-primary">Rendimentos após ajustes: {formatBRL(rendimentos.filter((r) => r.investment_id === i.id).reduce((s, r) => s + Number(r.amount), 0))}</p>
                      <p className="text-xs text-muted-foreground">{new Date(i.created_at).toLocaleDateString("pt-BR")}{p && i.status === "ativo" ? ` · simulado +${formatBRL(simularRendimento(Number(i.amount), p.taxaAnual, p.liquidezDias))}` : ""}</p>
                    </div>
                    <div className="max-w-40 min-w-0 break-words text-right">
                      <p className="font-medium">{formatBRL(Number(i.amount))}</p>
                      {i.status === "ativo" && !i.cancelled_at && i.confirmed_at && !p?.gratis && (() => {
                        const resgate = saques.find((w) => w.investment_id === i.id && (w.status === "pendente" || w.status === "pago"));
                        if (resgate) return <p className="text-xs text-muted-foreground">{resgate.status === "pago" ? "Resgate pago" : "Resgate solicitado"}</p>;
                        const libera = dataLiberacao(i.plan_id, i.confirmed_at);
                        if (!elegivelSaqueEspecial(lista, agora)) return <p className="text-xs text-destructive">{RESTRICAO_SAQUE_ESPECIAL}</p>;
                        const liberado = cicloDias(i.plan_id) === 0 || Date.now() >= libera.getTime();
                        return liberado
                          ? <div><Button variant="outline" size="sm" onClick={() => resgateMut.mutate(i.id)} disabled={resgateMut.isPending || !saqueDentroDoHorario(agora)}>Resgatar</Button>{<p className="mt-1 text-xs text-muted-foreground">{horarioSaqueTexto(agora)} · Taxa 14% · recebe {formatBRL(Number(i.amount) - taxaResgatePlano(i.plan_id, Number(i.amount)))}</p>}</div>
                          : <p className="text-xs text-muted-foreground">Resgate liberado em {libera.toLocaleDateString("pt-BR")}</p>;
                      })()}
                      <span className={`block text-xs ${i.cancelled_at || i.status === "recusado" ? "text-destructive" : vencido ? "text-muted-foreground" : i.status === "ativo" ? "text-success" : "text-muted-foreground"}`}>{i.cancelled_at ? `Cancelado · ${i.cancellation_reason}` : vencido ? "Plano inativo" : statusLabel[i.status]}</span>
                      {vencido && !i.cancelled_at && <p className="mt-1 text-xs text-muted-foreground">Seu plano já venceu</p>}
                    </div>
                    <WalletEarnings earnings={rendimentos.filter(r => r.investment_id === i.id)} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-ink p-5 text-ink-foreground">
      <p className="text-sm opacity-70">{label}</p>
      <p className="mt-1 font-display text-3xl text-gold">{value}</p>
    </div>
  );
}
