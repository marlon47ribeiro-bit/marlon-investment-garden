import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowLeft, Check, X } from "lucide-react";
import { toast } from "sonner";
import { isAdmin, listAllInvestments, setInvestmentStatus } from "@/lib/investments.functions";
import { getPlano, formatBRL } from "@/lib/planos";
import { planoExpirado, terminoPlano } from "@/lib/admin-investments";
import { RendimentosAdmin } from "@/components/RendimentosAdmin";
import { Button } from "@/components/ui/button";
import { AdminAction } from "@/components/AdminAction";

export const Route = createFileRoute("/_authenticated/admin-planos/$planId")({
  head: ({ params }) => {
    const title = `${getPlano(params.planId)?.nome ?? "Plano"} — Administrador Marvex Invest`;
    const description = "Clientes, pagamentos e rendimentos deste plano na Marvex Invest.";
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] };
  },
  component: AdminPlan,
});

function AdminPlan() {
  const { planId } = Route.useParams();
  const plan = getPlano(planId);
  const qc = useQueryClient();
  const check = useServerFn(isAdmin);
  const list = useServerFn(listAllInvestments);
  const update = useServerFn(setInvestmentStatus);
  const { data: allowed, isLoading: checking } = useQuery({ queryKey: ["isAdmin"], queryFn: () => check() });
  const { data: investments = [], isLoading, error } = useQuery({ queryKey: ["todas"], queryFn: () => list(), enabled: Boolean(allowed) });
  const [group, setGroup] = useState("andamento");
  const [search, setSearch] = useState("");
  const mutation = useMutation({ mutationFn: (data: { id: string; status: "ativo" | "recusado" }) => update({ data }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["todas"] }); toast.success("Pagamento atualizado."); }, onError: (e: Error) => toast.error(e.message) });
  if (checking) return <p className="p-5">Carregando...</p>;
  if (!allowed) return <p className="p-5">Acesso restrito ao administrador.</p>;
  if (!plan) return <p className="p-5">Plano não encontrado.</p>;
  const rows = investments.filter(i => i.plan_id === planId);
  const expired = rows.filter(i => planoExpirado(i, new Date()));
  const filtered = rows.filter(i => (group === "expirados" ? planoExpirado(i, new Date()) : !planoExpirado(i, new Date())) && `${i.user_email ?? ""} ${i.user_id}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="mx-auto min-w-0 max-w-6xl px-5 py-8">
    <Button asChild variant="ghost"><Link to="/admin"><ArrowLeft />Administrador</Link></Button>
    <h1 className="mt-5 text-3xl font-semibold">{plan.nome}</h1>
    <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
      <input aria-label="Buscar cliente do plano" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar cliente" className="min-w-0 rounded-lg border bg-card p-3" />
      <select aria-label="Situação das aplicações" value={group} onChange={e => setGroup(e.target.value)} className="min-w-0 rounded-lg border bg-card p-3"><option value="andamento">Em andamento ({rows.length - expired.length})</option><option value="expirados">Expirados ({expired.length})</option></select>
    </div>
    {isLoading && <p className="py-6">Carregando clientes...</p>}
    {error && <p role="alert" className="py-6 text-destructive">Não foi possível carregar os planos.</p>}
    <ul className="mt-5 divide-y">{filtered.map(i => <li key={i.id} className="py-4">
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3"><div className="min-w-0"><p className="break-all font-medium">{i.user_email ?? i.user_id}</p><p className="text-xs text-muted-foreground">{group === "expirados" ? `Expirado · ${terminoPlano(i)?.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}` : i.status === "ativo" ? "Ativo" : i.status === "pendente" ? "Aguardando pagamento" : "Recusado"}</p></div><strong className="whitespace-nowrap text-primary">{formatBRL(Number(i.amount))}</strong></div>
      {i.cancelled_at ? <p className="mt-2 break-words text-sm text-destructive">Cancelado · {i.cancellation_reason} · {new Date(i.cancelled_at).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</p> : (i.status === "ativo" || i.status === "pendente") && <div className="mt-3"><AdminAction investmentId={i.id} label={`${i.user_email ?? i.user_id} · ${plan.nome} · ${formatBRL(Number(i.amount))}`} /></div>}
      {i.status === "pendente" && !i.cancelled_at && <div className="mt-3 flex flex-wrap gap-2"><Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: i.id, status: "ativo" })}><Check />Confirmar pagamento</Button><Button variant="outline" size="sm" disabled={mutation.isPending} onClick={() => { if (window.confirm("Recusar este pagamento?")) mutation.mutate({ id: i.id, status: "recusado" }); }}><X />Recusar</Button></div>}
    </li>)}</ul>
    {!isLoading && !error && filtered.length === 0 && <p className="py-8 text-muted-foreground">Nenhum cliente nesta seleção.</p>}
    <RendimentosAdmin key={planId} planId={planId} />
  </section>;
}