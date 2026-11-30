import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRef, useState } from "react";
import { RotateCw, Gift } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Roleta } from "@/components/Roleta";
import { listarMeusGiros, girarRoleta } from "@/lib/roleta.functions";
import { girosDisponiveis, premiosRoleta, setorPremio } from "@/lib/roleta";
import { formatBRL } from "@/lib/planos";

export const Route = createFileRoute("/_authenticated/roleta")({
  head: () => ({ meta: [
    { title: "Roleta de indicações — Marvex Invest" },
    { name: "description", content: "Seus giros de indicações e prêmios de R$ 0,50 a R$ 6,00." },
    { property: "og:title", content: "Roleta de indicações — Marvex Invest" },
    { property: "og:description", content: "Acompanhe seus giros e bônus de indicação na Marvex Invest." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  component: PaginaRoleta,
});

function PaginaRoleta() {
  const qc = useQueryClient();
  const listar = useServerFn(listarMeusGiros);
  const girar = useServerFn(girarRoleta);
  const { data: giros = [], isLoading, error } = useQuery({ queryKey: ["meus-giros"], queryFn: () => listar(), refetchInterval: 30_000 });
  const roda = useRef<SVGSVGElement>(null);
  const rotacao = useRef(0);
  const [ganho, setGanho] = useState<number | null>(null);
  const disponiveis = girosDisponiveis(giros);
  const historico = giros.filter((g) => g.spun_at !== null);
  const total = premiosRoleta(giros).reduce((s, p) => s + p.amount, 0);
  const m = useMutation({
    mutationFn: async () => {
      const proximo = disponiveis[0];
      if (!proximo) throw new Error("Nenhum giro disponível.");
      const row = await girar({ data: { id: proximo.id } });
      const valor = Number(row.amount);
      const alvo = 360 - (setorPremio(valor) * 30 + 15);
      rotacao.current += 1800 + (alvo - rotacao.current % 360 + 360) % 360;
      if (roda.current) roda.current.style.transform = `rotate(${rotacao.current}deg)`;
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) await new Promise((resolve) => setTimeout(resolve, 4200));
      return valor;
    },
    onMutate: () => setGanho(null),
    onSuccess: (valor) => {
      setGanho(valor);
      qc.invalidateQueries({ queryKey: ["meus-giros"] });
      toast.success(`${formatBRL(valor)} creditados no saldo de saque!`);
    },
    onError: (e: Error) => { toast.error(e.message); qc.invalidateQueries({ queryKey: ["meus-giros"] }); },
  });
  return <main className="mx-auto max-w-5xl px-5 py-10">
    <p className="text-sm font-medium text-primary">Bônus de indicação</p>
    <h1 className="mt-2 text-4xl font-semibold">Roleta de indicações</h1>
    <p className="mt-3 max-w-2xl text-muted-foreground">Cada indicado que ativar seu primeiro plano pago libera um giro para você. Prêmios aleatórios de R$ 0,50 a R$ 6,00.</p>
    <div className="mt-8 grid items-center gap-8 md:grid-cols-2">
      <Roleta ref={roda} />
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">Giros disponíveis</p><p className="mt-1 font-display text-5xl text-primary">{isLoading ? "…" : disponiveis.length}</p>
        <Button size="lg" className="mt-6 w-full" disabled={isLoading || !!error || m.isPending || !disponiveis.length} onClick={() => m.mutate()}><RotateCw />{m.isPending ? "Girando…" : "Girar roleta"}</Button>
        {error && <p role="alert" className="mt-3 text-sm text-destructive">Não foi possível carregar seus giros. Tente novamente.</p>}
        {!isLoading && !error && !disponiveis.length && <p className="mt-3 text-sm text-muted-foreground">Nenhum giro disponível no momento.</p>}
        <div aria-live="polite" className="mt-6 min-h-24">
          {ganho !== null && <><p className="flex items-center gap-2 text-primary"><Gift className="size-5" /> Você ganhou</p><p className="mt-2 font-display text-4xl font-semibold text-primary">{formatBRL(ganho)}</p></>}
        </div>
        <p className="text-sm text-muted-foreground">Prêmios entram no saldo de saque. Para sacar, é necessário um plano pago confirmado; mínimo de R$ 10,00 e taxa de 20%.</p>
        <div className="mt-5 flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/carteira" search={{ plano: undefined }}>Meu link de indicação</Link></Button><Button asChild variant="outline"><Link to="/saques">Saldo de saque</Link></Button></div>
      </div>
    </div>
    <section className="mt-12 border-t pt-6"><div className="flex flex-wrap justify-between gap-3"><h2 className="text-2xl font-semibold">Seus prêmios</h2><p className="text-sm text-muted-foreground">Total: <strong className="text-primary">{formatBRL(total)}</strong></p></div>
      {!historico.length ? <p className="mt-4 text-sm text-muted-foreground">Nenhum prêmio resgatado ainda.</p> : <ul className="mt-4 divide-y">{historico.map((g) => <li key={g.id} className="flex justify-between gap-3 py-4 text-sm"><span>{g.spun_at ? new Date(g.spun_at).toLocaleString("pt-BR") : ""}</span><strong className="text-primary">{formatBRL(Number(g.amount))}</strong></li>)}</ul>}
    </section>
  </main>;
}
