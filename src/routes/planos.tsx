import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { CATEGORIAS, PLANOS, type Categoria } from "@/lib/planos";
import { PlanoCard } from "@/components/PlanoCard";

export const Route = createFileRoute("/planos")({
  head: () => ({
    meta: [
      { title: "Planos de investimento — Marlon Invest" },
      { name: "description", content: "Seis planos de investimento de R$ 20 a R$ 550, pagos via Pix. Percentuais ilustrativos e não garantidos." },
      { property: "og:title", content: "Planos de investimento — Marlon Invest" },
      { property: "og:description", content: "Pós-fixado, Prazo Fixo, Imobiliário, Multimercado, Renda Imobiliária e Ações." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Planos,
});

function Planos() {
  const [filtro, setFiltro] = useState<Categoria | "Todos">("Todos");
  const lista = filtro === "Todos" ? PLANOS : PLANOS.filter((p) => p.categoria === filtro);
  return (
    <section className="mx-auto max-w-6xl px-5 py-16">
      <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">Planos</p>
      <h1 className="mt-2 text-5xl font-semibold">Nossos planos de investimento</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted-foreground">
        Todas as aplicações vão de <strong className="text-foreground">R$ 20</strong> a <strong className="text-foreground">R$ 550</strong> e são pagas via Pix.
      </p>
      <p className="mt-3 max-w-2xl rounded-xl border-l-4 border-gold bg-accent/50 p-4 text-sm">
        Os percentuais são <strong>apenas ilustrativos e não garantidos</strong>. Todo plano pode render menos, não render nada ou ter perdas. Nenhum plano tem FGC, seguro ou outra proteção.{" "}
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
        {lista.map((p) => <PlanoCard key={p.id} plano={p} />)}
      </div>
    </section>
  );
}
