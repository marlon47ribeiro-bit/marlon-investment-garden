import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CATEGORIAS, PLANOS, getPlano, type Plano, type Categoria } from "@/lib/planos";
import { PlanoCard } from "@/components/PlanoCard";
import { ComprarPlano } from "@/components/ComprarPlano";

export const Route = createFileRoute("/planos")({
  head: () => ({
    meta: [
      { title: "Planos de investimento — Marvex Invest" },
      { name: "description", content: "Planos de ciclos de 7, 15 e 30 dias, planos diários e um plano grátis de 3 dias. Pagamentos via Pix." },
      { property: "og:title", content: "Planos de investimento — Marvex Invest" },
      { property: "og:description", content: "Planos de ciclo, rendimento diário e experiência grátis de 3 dias." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Planos,
});

function Planos() {
  const [filtro, setFiltro] = useState<Categoria | "Todos">("Todos");
  const [compra, setCompra] = useState<Plano | null>(null);
  useEffect(() => {
    const id = sessionStorage.getItem("plano_compra");
    if (id) { setCompra(getPlano(id) ?? null); sessionStorage.removeItem("plano_compra"); }
  }, []);
  const lista = filtro === "Todos" ? PLANOS : PLANOS.filter((p) => p.categoria === filtro);
  return (
    <section className="mx-auto max-w-6xl px-5 py-16">
      <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">Planos</p>
      <h1 className="mt-2 text-5xl font-semibold">Nossos planos de investimento</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
         Planos diários de 20 dias com valor à sua escolha ou preços fixos de <strong className="text-foreground">R$ 100</strong> a <strong className="text-foreground">R$ 1.000</strong> via Pix, além dos ciclos e do grátis de 3 dias.
      </p>
      <p className="mt-3 max-w-2xl rounded-xl border-l-4 border-gold bg-accent/50 p-4 text-sm">
        Os percentuais são mostrados <strong>ao mês</strong>. Todo plano pode render menos, não render nada ou ter perdas. Nenhum plano tem FGC, seguro ou outra proteção.{" "}
        <Link to="/riscos" className="text-primary underline">Leia os riscos</Link>.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        {(["Todos", ...CATEGORIAS] as const).map((c) => (
          <button
            key={c}
            onClick={() => setFiltro(c)}
            className={`rounded-full border px-4 py-2 text-sm transition ${filtro === c ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"}`}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {lista.map((p) => <PlanoCard key={p.id} plano={p} onComprar={setCompra} />)}
      </div>
      {compra && <ComprarPlano key={compra.id} plano={compra} onClose={() => setCompra(null)} />}
    </section>
  );
}
