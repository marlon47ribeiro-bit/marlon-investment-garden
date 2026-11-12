import { createFileRoute, Link } from "@tanstack/react-router";
import hero from "@/assets/hero-invest.jpg";
import { PLANOS } from "@/lib/planos";
import { PlanoCard } from "@/components/PlanoCard";
import { AnuncioWhatsappGrande } from "@/components/AnuncioWhatsapp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Marvex Invest — Comece a investir a partir de R$ 20" },
      { name: "description", content: "Planos de investimento de R$ 20 a R$ 550 com pagamento via Pix. Conheça os riscos antes de investir." },
      { property: "og:title", content: "Marvex Invest — Comece a investir a partir de R$ 20" },
      { property: "og:description", content: "Planos de investimento de R$ 20 a R$ 550 com pagamento via Pix." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const passos = [
  { n: "01", t: "Cadastre-se", d: "Crie sua conta gratuita com e-mail ou Google." },
  { n: "02", t: "Pague com Pix", d: "Escolha o plano e o valor, e pague pelo QR Code." },
  { n: "03", t: "Acompanhe", d: "Veja seus planos e simulações de rendimento na carteira." },
];

function Index() {
  return (
    <>
      <section className="relative overflow-hidden bg-ink text-ink-foreground">
        <img src={hero} alt="Moedas de ouro sobre mármore verde" width={1600} height={1008} className="absolute inset-0 h-full w-full object-cover opacity-70" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/80 to-transparent" />
        <div className="relative mx-auto max-w-6xl px-5 py-24 sm:py-32">
          <p className="text-sm uppercase tracking-[0.2em] text-gold">Marvex Invest</p>
          <h1 className="mt-4 max-w-2xl text-5xl font-semibold leading-tight sm:text-6xl">
            Comece a investir <em className="text-gold">a partir de R$ 20.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg opacity-85">
            Crie sua conta, conheça os riscos de cada plano e pague com Pix. Todo investimento pode oscilar e ter perdas.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/auth" search={{ modo: "cadastro" }} className="rounded-full bg-gold px-6 py-3 font-medium text-gold-foreground hover:opacity-90">Abrir minha conta</Link>
            <Link to="/planos" className="rounded-full border border-ink-foreground/40 px-6 py-3 font-medium hover:bg-ink-foreground/10">Ver planos</Link>
          </div>
          <dl className="mt-14 grid max-w-lg grid-cols-3 gap-6">
            {[["R$ 20", "aplicação mínima"], ["R$ 550", "aplicação máxima"], ["Pix", "confirmação manual"]].map(([v, l]) => (
              <div key={l}><dt className="font-display text-3xl text-gold">{v}</dt><dd className="text-sm opacity-75">{l}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <AnuncioWhatsappGrande />
      <section className="mx-auto max-w-6xl px-5 py-20">
        <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">Como funciona</p>
        <h2 className="mt-2 text-4xl font-semibold">Três passos para começar</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {passos.map((p) => (
            <div key={p.n} className="rounded-2xl border bg-card p-6">
              <span className="font-display text-3xl text-gold">{p.n}</span>
              <h3 className="mt-3 text-xl font-semibold">{p.t}</h3>
              <p className="mt-2 text-muted-foreground">{p.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">Planos em destaque</p>
            <h2 className="mt-2 text-4xl font-semibold">Escolha onde investir</h2>
          </div>
          <Link to="/planos" className="font-medium text-primary hover:underline">Ver todos os planos →</Link>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PLANOS.filter((p) => p.destaque).map((p) => <PlanoCard key={p.id} plano={p} />)}
        </div>
        <p className="mt-8 text-sm text-muted-foreground">
          Percentuais são apenas ilustrativos e não garantidos. Investir envolve risco de perda.{" "}
          <Link to="/riscos" className="text-primary underline">Saiba mais</Link>
        </p>
      </section>
    </>
  );
}
