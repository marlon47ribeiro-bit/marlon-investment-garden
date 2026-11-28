import { createFileRoute, Link } from "@tanstack/react-router";
import hero from "@/assets/hero-invest.jpg";
import { PLANOS } from "@/lib/planos";
import { PlanoCard } from "@/components/PlanoCard";
import { AnuncioWhatsappGrande } from "@/components/AnuncioWhatsapp";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Natal Feliz — Um fim de ano cheio de possibilidades" },
      { name: "description", content: "Conheça a plataforma Natal Feliz, consulte as condições e os riscos antes de escolher um plano." },
      { property: "og:title", content: "Natal Feliz — Um fim de ano cheio de possibilidades" },
      { property: "og:description", content: "Conheça a plataforma Natal Feliz e veja as informações dos planos." },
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
      <section className="christmas-hero relative overflow-hidden text-ink-foreground">
        <img src={hero} alt="Ambiente festivo com tons verdes e dourados" width={1600} height={1008} className="absolute inset-0 h-full w-full object-cover opacity-55" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink/95 via-ink/78 to-holiday-red/45" />
        <span className="christmas-ornament" aria-hidden="true" />
        <span className="christmas-ornament christmas-ornament-red" aria-hidden="true" />
        <div className="christmas-hero-copy relative mx-auto max-w-6xl px-5 py-24 sm:py-32">
          <p className="christmas-eyebrow text-sm font-semibold uppercase tracking-[0.16em]">✦ Uma celebração especial ✦</p>
          <h1 className="mt-6 max-w-3xl text-5xl font-semibold leading-[1.04] sm:text-7xl">
            Um Natal cheio de <em className="bg-gradient-to-r from-gold via-yellow-100 to-gold bg-clip-text text-transparent">novas possibilidades.</em>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-foreground/85">
            Conheça a plataforma Natal Feliz, consulte as condições de cada plano e leia atentamente os riscos antes de decidir.
          </p>
          <div className="mt-9 flex flex-wrap gap-4">
            <Link to="/auth" search={{ modo: "cadastro" }} className="christmas-button inline-flex items-center rounded-full px-7 py-3.5 font-semibold">Começar agora <span aria-hidden="true" className="ml-2">→</span></Link>
            <Link to="/planos" className="inline-flex items-center rounded-full border border-ink-foreground/45 bg-ink-foreground/10 px-7 py-3.5 font-semibold shadow-lg backdrop-blur-md transition hover:bg-ink-foreground/20">Conhecer os planos</Link>
          </div>
          <dl className="mt-16 grid max-w-2xl grid-cols-3 gap-3 sm:gap-6">
            {[["R$ 20", "valor inicial"], ["R$ 550", "valor máximo"], ["Pix", "pagamento" ]].map(([v, l]) => (
              <div key={l} className="glass-card rounded-2xl px-3 py-4 text-ink-foreground sm:px-5 sm:py-5">
                <dt className="font-display text-2xl font-semibold text-gold sm:text-3xl">{v}</dt><dd className="mt-1 text-xs text-ink-foreground/75 sm:text-sm">{l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <AnuncioWhatsappGrande />
      <section className="mx-auto max-w-6xl px-5 py-20 sm:py-24">
        <p className="christmas-eyebrow bg-primary text-primary-foreground">✦ Simples e transparente</p>
        <h2 className="holiday-section-heading mt-5 text-4xl font-semibold sm:text-5xl">Três passos para conhecer a plataforma</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {passos.map((p) => (
            <div key={p.n} className="glass-card lift-card rounded-3xl p-7">
              <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-gold to-amber-700 font-display text-xl font-bold text-gold-foreground shadow-[0_5px_0_oklch(0.48_0.1_58),0_12px_22px_oklch(0.18_0.06_150/0.18)]">{p.n}</span>
              <h3 className="mt-5 text-2xl font-semibold">{p.t}</h3>
              <p className="mt-2 leading-relaxed text-muted-foreground">{p.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-12">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-holiday-red">Escolha com atenção</p>
            <h2 className="holiday-section-heading mt-2 text-4xl font-semibold sm:text-5xl">Planos em destaque</h2>
          </div>
          <Link to="/planos" className="rounded-full border border-primary/25 bg-card px-5 py-2.5 font-semibold text-primary shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">Ver todos os planos →</Link>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {PLANOS.filter((p) => p.destaque).map((p) => <PlanoCard key={p.id} plano={p} />)}
        </div>
        <p className="mt-8 rounded-2xl border border-holiday-red/20 bg-holiday-red/5 p-4 text-sm text-muted-foreground">
          Informações e percentuais podem estar sujeitos a condições e não representam garantia de resultado. Há risco de perda. {" "}
          <Link to="/riscos" className="font-semibold text-primary underline underline-offset-4">Leia os riscos antes de decidir.</Link>
        </p>
      </section>
    </>
  );
}
