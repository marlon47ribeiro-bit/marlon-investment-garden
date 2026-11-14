import { Link } from "@tanstack/react-router";
import { formatBRL, formatPct, type Plano } from "@/lib/planos";
import { Button } from "@/components/ui/button";
import { fotoDoPlano } from "@/lib/plano-fotos";

export function PlanoCard({ plano, onComprar }: { plano: Plano; onComprar?: (plano: Plano) => void }) {
  const riscoCor =
    plano.risco === "Risco alto" ? "bg-destructive/10 text-destructive" : plano.risco === "Risco moderado" ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground";
  const foto = fotoDoPlano(plano.id);
  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border bg-card p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <img src={foto.url} alt={`${foto.nome} — ${plano.nome}`} loading="lazy" className="-mx-6 -mt-6 mb-5 aspect-[16/9] w-[calc(100%+3rem)] max-w-none object-cover" />
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium uppercase tracking-wider text-muted-foreground">{plano.categoria}</span>
        <span className={`rounded-full px-2.5 py-1 font-medium ${riscoCor}`}>{plano.risco}</span>
      </div>
      <h3 className="mt-4 text-2xl font-semibold">{plano.nome}</h3>
      <p className="mt-2 flex-1 text-sm text-muted-foreground">{plano.descricao}</p>
      <div className="mt-5 rounded-xl bg-muted p-4">
        <p className="text-xs text-muted-foreground">{plano.gratis ? "Rendimentos definidos pelo administrador" : "Taxa mensal"}</p>
        <p className="font-display text-3xl font-semibold text-primary">{plano.gratis ? "Grátis" : formatPct(plano.taxaAnual)}</p>
      </div>
      <div className="mt-4 rounded-xl border p-4 text-sm">
        <p className="font-medium">Como funciona</p>
        <p className="mt-1 text-muted-foreground">{plano.comoFunciona}</p>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-muted-foreground">Liquidez</dt><dd className="font-medium">{plano.liquidezDias} dias</dd></div>
        <div><dt className="text-muted-foreground">Valor por aplicação</dt><dd className="font-medium">{plano.gratis ? "Sem pagamento" : plano.min === plano.max ? formatBRL(plano.min) : `${formatBRL(plano.min)} a ${formatBRL(plano.max)}`}</dd></div>
      </dl>
      {onComprar ? <Button className="mt-6 rounded-full" onClick={() => onComprar(plano)}>{plano.gratis ? "Ativar plano grátis" : "Investir neste plano"}</Button> : <Button asChild className="mt-6 rounded-full"><Link to="/planos">{plano.gratis ? "Ativar plano grátis" : "Investir neste plano"}</Link></Button>}
    </article>
  );
}
