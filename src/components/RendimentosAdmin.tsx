import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Plus, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { listAllInvestments } from "@/lib/investments.functions";
import { lancarRendimento, listarRendimentosAdmin } from "@/lib/rendimentos.functions";
import { PLANOS, formatBRL, getPlano } from "@/lib/planos";
import { validarRendimento } from "@/lib/rendimentos";
import { supabase } from "@/integrations/supabase/client";
import { planoExpirado } from "@/lib/admin-investments";
import { CorrectEarning } from "@/components/CorrectEarning";
import { listarSaldosAdmin, listarUsuarios } from "@/lib/perfis.functions";

export function RendimentosAdmin({ planId, mode = "earnings" }: { planId?: string; mode?: "earnings" | "corrections" }) {
  const qc = useQueryClient();
  const listar = useServerFn(listAllInvestments);
  const listarGanhos = useServerFn(listarRendimentosAdmin);
  const lancar = useServerFn(lancarRendimento);
  const listarSaldos = useServerFn(listarSaldosAdmin);
  const listarClientes = useServerFn(listarUsuarios);
  const { data: clientes = [] } = useQuery({ queryKey: ["usuarios-admin"], queryFn: () => listarClientes(), enabled: mode === "corrections" });
  const clientePorId = new Map(clientes.map(c => [c.user_id, c]));
  const { data: saldos = [], error: erroSaldos, isFetching: atualizandoSaldos, dataUpdatedAt, refetch: atualizarSaldos } = useQuery({ queryKey: ["saldos-admin"], queryFn: () => listarSaldos(), enabled: mode === "corrections", refetchInterval: 30_000 });
  const saldoPorId = new Map(saldos.map(s => [s.user_id, Number(s.balance)]));
  useEffect(() => {
    if (mode !== "corrections") return;
    let disposed = false;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    void supabase.auth.getSession().then(async ({ data }) => {
      if (disposed || !data.session) return;
      channel = supabase.channel(`admin-balances:${data.session.user.id}`, { config: { private: true } });
      channel.on("broadcast", { event: "balance-changed" }, () => { void qc.invalidateQueries({ queryKey: ["saldos-admin"] }); });
      await supabase.realtime.setAuth();
      if (!disposed) channel.subscribe(status => { if (status === "SUBSCRIBED") void qc.invalidateQueries({ queryKey: ["saldos-admin"] }); });
    }).catch(() => { /* Periodic refresh covers reconnects and cycle releases. */ });
    return () => { disposed = true; if (channel) void supabase.removeChannel(channel); };
  }, [mode, qc]);
  const { data: investimentos = [], error: erroInvestimentos } = useQuery({ queryKey: ["todas"], queryFn: () => listar() });
  const { data: rendimentos = [], error: erroRendimentos } = useQuery({ queryKey: ["rendimentos-admin"], queryFn: () => listarGanhos() });
  const [id, setId] = useState("");
  const [buscaEmail, setBuscaEmail] = useState("");
  const [grupo, setGrupo] = useState("ativos");
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);
  const [valor, setValor] = useState("");
  const [data, setData] = useState(() => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" }));
  const ativos = investimentos.filter((i) => userId && i.user_id !== userId && !i.cancelled_at && i.status === "ativo" && i.confirmed_at && (!planId || i.plan_id === planId) && planoExpirado(i, new Date()) === (grupo === "expirados"));
  const historico = rendimentos.filter(r => {
    const i = investimentos.find(item => item.id === r.investment_id);
    return (!planId || i?.plan_id === planId) && (!buscaEmail.trim() || (i?.user_email ?? "").toLocaleLowerCase("pt-BR").includes(buscaEmail.trim().toLocaleLowerCase("pt-BR")));
  });
  const planosComRendimentos = investimentos.filter(i => historico.some(r => r.investment_id === i.id));
  const numero = Number(valor.replace(",", "."));
  const mut = useMutation({
    mutationFn: () => lancar({ data: { investmentId: id, amount: numero, date: data } }),
    onSuccess: () => { setValor(""); qc.invalidateQueries({ queryKey: ["rendimentos-admin"] }); qc.invalidateQueries({ queryKey: ["meus-rendimentos"] }); toast.success("Rendimento diário lançado na carteira do cliente."); },
    onError: (e: Error) => toast.error(e.message),
  });
  return <section className="mt-8 min-w-0">
    <h2 className="text-2xl font-semibold">{mode === "corrections" ? "Corrigir saldos de rendimentos" : "Lançar rendimentos"}</h2>
    {mode === "corrections" && <>
      <label className="mt-4 block max-w-lg text-sm">Gmail ou e-mail do cliente<input type="search" aria-label="Buscar rendimentos pelo e-mail do cliente" placeholder="Digite o e-mail do cliente" value={buscaEmail} onChange={e => setBuscaEmail(e.target.value)} className="mt-1 w-full rounded-lg border bg-card p-3" /></label>
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xl font-semibold">Saldo real da conta</h3><Button variant="ghost" size="icon" aria-label="Atualizar saldos" title="Atualizar saldos" disabled={atualizandoSaldos} onClick={() => void atualizarSaldos()}><RefreshCw className={`size-4 ${atualizandoSaldos ? "animate-spin" : ""}`} /></Button></div>
        <p className="mt-1 text-xs text-muted-foreground">{dataUpdatedAt ? `Atualizado às ${new Date(dataUpdatedAt).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo" })} · Brasília` : "Carregando saldos..."}</p>
        {erroSaldos && <p role="alert" className="mt-2 text-sm text-destructive">Não foi possível atualizar os saldos. Tente novamente.</p>}
        <ul className="mt-3 divide-y">{saldos.filter(s => !buscaEmail.trim() || (clientePorId.get(s.user_id)?.email ?? "").toLocaleLowerCase("pt-BR").includes(buscaEmail.trim().toLocaleLowerCase("pt-BR"))).map(s => <li key={s.user_id} className="min-w-0 py-3"><p className="break-all text-sm font-medium">{clientePorId.get(s.user_id)?.email ?? s.user_id}</p><div className="mt-1 flex flex-wrap justify-between gap-2 text-sm"><span>Saldo disponível para saque</span><strong className="text-primary">{erroSaldos ? "Indisponível no momento" : formatBRL(Number(s.balance))}</strong></div></li>)}</ul>
      </div>
      <div className="mt-6"><h3 className="text-xl font-semibold">Saldos lançados por plano</h3><ul className="mt-3 divide-y">{planosComRendimentos.map(i => {
        const ganhos = historico.filter(r => r.investment_id === i.id);
        const original = ganhos.reduce((s, r) => s + Number(r.original_amount), 0);
        const atual = ganhos.reduce((s, r) => s + Number(r.amount), 0);
        return <li key={i.id} className="min-w-0 py-4"><p className="break-all text-sm font-medium">{i.user_email ?? i.user_id}</p><p className="text-xs text-muted-foreground">{i.contracted_plan_name ?? getPlano(i.plan_id)?.nome} · {i.id.slice(0, 8)}</p><dl className="mt-2 grid gap-1 text-sm"><div className="flex flex-wrap justify-between gap-2"><dt>Originais</dt><dd>{formatBRL(original)}</dd></div><div className="flex flex-wrap justify-between gap-2"><dt>Ajustes</dt><dd>{formatBRL(Math.round((atual - original) * 100) / 100)}</dd></div><div className="flex flex-wrap justify-between gap-2 font-semibold text-primary"><dt>Rendimentos após ajustes</dt><dd>{formatBRL(atual)}</dd></div></dl></li>;
      })}</ul>{planosComRendimentos.length === 0 && <p className="py-4 text-sm text-muted-foreground">Nenhum plano com rendimentos para esta busca.</p>}</div>
    </>}
    {mode === "earnings" && <>
    <label className="mt-4 block max-w-sm text-sm">Situação dos planos<select aria-label="Situação dos planos" value={grupo} onChange={e => { setGrupo(e.target.value); setId(""); }} className="mt-1 w-full rounded-lg border bg-card p-3"><option value="ativos">Planos em andamento</option><option value="expirados">Planos expirados · lançamentos anteriores</option></select></label>
    {(erroInvestimentos || erroRendimentos) && <p role="alert" className="mt-3 text-sm text-destructive">Não foi possível carregar os rendimentos.</p>}
    <form onSubmit={(e) => { e.preventDefault(); if (id && !validarRendimento(numero)) mut.mutate(); }} className="mt-5 grid items-end gap-4 md:grid-cols-[minmax(0,2fr)_1fr_1fr_auto]">
      <label className="min-w-0 text-sm">Cliente e plano<select aria-label="Cliente e plano" required value={id} onChange={(e) => setId(e.target.value)} className="mt-1 w-full rounded-lg border bg-card p-3"><option value="">Selecione o cliente e o plano</option>{PLANOS.filter(p => !planId || p.id === planId).map((p) => {
        const clientes = ativos.filter((i) => i.plan_id === p.id);
        return <optgroup key={p.id} label={p.nome}>{clientes.length === 0 ? <option disabled value={`sem-cliente-${p.id}`}>Nenhuma aplicação ativa</option> : clientes.map((i) => <option key={i.id} value={i.id}>{i.user_email ?? i.user_id} · {p.nome} · {i.id.slice(0, 8)}</option>)}</optgroup>;
      })}</select></label>
      <label className="min-w-0 text-sm">Data do rendimento<input aria-label="Data do rendimento" required type="date" value={data} onChange={(e) => setData(e.target.value)} className="mt-1 min-w-0 w-full rounded-lg border bg-card p-3" /></label>
      <label className="min-w-0 text-sm">Rendimento (R$)<input aria-label="Rendimento (R$)" required inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} className="mt-1 min-w-0 w-full rounded-lg border bg-card p-3" /></label>
      <Button type="submit" disabled={!id || !!validarRendimento(numero) || mut.isPending} className="h-11"><Plus />{mut.isPending ? "Salvando..." : "Lançar rendimento"}</Button>
    </form>
    </>}
    <div className="mt-8">
      <h3 className="text-xl font-semibold">{mode === "corrections" ? "Lançamentos para corrigir" : "Histórico de rendimentos"}</h3>
      <ul className="mt-3 divide-y">{historico.map(r => {
        const i = investimentos.find(item => item.id === r.investment_id);
        const nome = i?.contracted_plan_name ?? getPlano(i?.plan_id ?? "")?.nome ?? i?.plan_id;
        const dia = new Date(`${r.earning_date}T12:00:00`).toLocaleDateString("pt-BR");
        return <li key={r.id} className="min-w-0 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0"><p className="break-all text-sm font-medium">{i?.user_email ?? r.user_id}</p><p className="text-xs text-muted-foreground">{nome} · {i?.id.slice(0, 8)} · {dia}</p></div>
            <div className="flex flex-wrap items-center gap-3"><strong className="text-primary">{formatBRL(Number(r.amount))}</strong>{mode === "corrections" && userId && r.user_id !== userId && i && !i.cancelled_at && i.status === "ativo" && <CorrectEarning earningId={r.id} amount={Number(r.amount)} accountBalance={erroSaldos ? undefined : saldoPorId.get(r.user_id)} label={`${i.user_email ?? r.user_id} · ${nome} · ${dia}`} />}</div>
          </div>
          {r.adjustments.length > 0 && <details className="mt-2 text-sm"><summary className="cursor-pointer text-muted-foreground">Correções ({r.adjustments.length}) · original {formatBRL(Number(r.original_amount))}</summary><ul className="mt-2 space-y-2">{r.adjustments.map(a => <li key={a.id} className="break-words text-xs text-muted-foreground">{formatBRL(Number(a.previous_amount))} → {formatBRL(Number(a.corrected_amount))} · {new Date(a.created_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })} (Brasília) · {a.reason} · ADM {a.created_by.slice(0, 8)}</li>)}</ul></details>}
        </li>;
      })}</ul>
      {historico.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum rendimento lançado.</p>}
    </div>
  </section>;
}