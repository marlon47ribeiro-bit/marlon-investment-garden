import { Link } from "@tanstack/react-router";
import { formatBRL, formatPct, type Plano } from "@/lib/planos";
import { Button } from "@/components/ui/button";
import { fotoDoPlano } from "@/lib/plano-fotos";

export function PlanoCard({ plano, onComprar }: { plano: Plano; onComprar?: (plano: Plano) => void }) {
  const riscoCor =
    plano.risco === "Risco alto" ? "bg-destructive/10 text-destructive" : plano.risco === "Risco moderado" ? "bg-accent text-accent-foreground" : "bg-secondary text-secondary-foreground";
  const foto = fotoDoPlano(plano.id);
  return (
    <article className="glass-card lift-card relative flex flex-col overflow-hidden rounded-3xl p-6">
      <div className="relative -mx-6 -mt-6 mb-5 overflow-hidden">
        <img src={foto.url} alt={`${foto.nome} — ${plano.nome}`} loading="lazy" className="aspect-[16/9] w-full object-cover transition duration-500 hover:scale-[1.04]" />
        <span aria-hidden="true" className="absolute right-4 top-4 rounded-full border border-white/40 bg-ink/60 px-3 py-1 text-xs font-semibold text-gold shadow-lg backdrop-blur">Natal Feliz ✦</span>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold uppercase tracking-wider text-primary">{plano.categoria}</span>
        <span className={`rounded-full border border-white/40 px-2.5 py-1 font-semibold shadow-sm ${riscoCor}`}>{plano.risco}</span>
      </div>
      <h3 className="mt-4 text-2xl font-semibold">{plano.nome}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{plano.descricao}</p>
      <div className="mt-5 rounded-2xl border border-gold/25 bg-gradient-to-br from-secondary via-card to-accent/35 p-4 shadow-inner">
        <p className="text-xs text-muted-foreground">{plano.gratis ? "Rendimentos definidos pelo administrador" : "Taxa mensal"}</p>
        <p className="font-display text-3xl font-semibold text-primary">{plano.gratis ? "Grátis" : formatPct(plano.taxaAnual)}</p>
      </div>
      <div className="mt-4 rounded-2xl border border-border/80 bg-card/70 p-4 text-sm shadow-sm">
        <p className="font-semibold">Como funciona</p>
        <p className="mt-1 leading-relaxed text-muted-foreground">{plano.comoFunciona}</p>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div><dt className="text-muted-foreground">Liquidez</dt><dd className="font-semibold">{plano.liquidezDias} dias</dd></div>
        <div><dt className="text-muted-foreground">Valor por aplicação</dt><dd className="font-semibold">{plano.gratis ? "Sem pagamento" : plano.min === plano.max ? formatBRL(plano.min) : `${formatBRL(plano.min)} a ${formatBRL(plano.max)}`}</dd></div>
      </dl>
      {onComprar ? <Button className="christmas-button mt-6 rounded-full font-semibold" onClick={() => onComprar(plano)}>{plano.gratis ? "Ativar plano grátis" : "Investir neste plano"}</Button> : <Button asChild className="christmas-button mt-6 rounded-full font-semibold"><Link to="/planos">{plano.gratis ? "Ativar plano grátis" : "Conhecer o plano"}</Link></Button>}
    </article>
  );
}
