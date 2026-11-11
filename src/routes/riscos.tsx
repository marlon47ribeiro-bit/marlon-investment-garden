import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/riscos")({
  head: () => ({
    meta: [
      { title: "Riscos do investimento — Marvex Invest" },
      { name: "description", content: "Leia com atenção os riscos antes de investir: percentuais ilustrativos, possibilidade de perdas, ausência de garantias e mais." },
      { property: "og:title", content: "Riscos do investimento — Marvex Invest" },
      { property: "og:description", content: "Tudo o que você precisa saber antes de investir." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Riscos,
});

const itens = [
  ["Os percentuais são apenas ilustrativos", "Os percentuais mostrados em cada plano servem só como exemplo. Não são promessa, previsão nem garantia. O resultado real pode ser menor, zero ou negativo."],
  ["Você pode perder dinheiro", "Todo investimento tem risco. Dependendo do plano, você pode perder parte ou, em casos extremos, todo o valor aplicado. Invista apenas o que você pode deixar aplicado sem prejudicar suas contas do dia a dia."],
  ["Sem autorização, garantia ou proteção", "A Marvex Invest não é banco, corretora ou instituição autorizada pelo Banco Central ou pela CVM. Os planos não têm cobertura do Fundo Garantidor de Créditos (FGC), seguro ou qualquer outra garantia ou proteção."],
  ["Liquidez e prazos", "Alguns planos têm prazo mínimo ou demoram para devolver o dinheiro. Antes do prazo, o resgate pode não ser possível ou pode ser feito por um valor menor."],
  ["Simulações são apenas ilustrativas", "Os valores de 'simulação' e 'rendimento simulado' no site são exemplos calculados com o percentual ilustrativo do plano. Eles não representam saldo disponível nem valor que será pago."],
  ["Impostos e custos", "Pode haver cobrança de impostos sobre os ganhos, conforme a legislação. Nenhum plano é anunciado como isento."],
  ["Confirmação do pagamento", "O pagamento via Pix é conferido manualmente. Seu plano só fica ativo depois que o pagamento for confirmado."],
];

function Riscos() {
  return (
    <section className="mx-auto max-w-3xl px-5 py-16">
      <p className="text-sm uppercase tracking-[0.2em] text-muted-foreground">Antes de investir</p>
      <h1 className="mt-2 text-5xl font-semibold">Riscos do investimento</h1>
      <p className="mt-4 text-lg text-muted-foreground">
        Leia com atenção. Investir envolve riscos, e as informações deste site não são recomendação de investimento. Em caso de dúvida, procure um profissional certificado.
      </p>
      <ol className="mt-10 space-y-6">
        {itens.map(([t, d], i) => (
          <li key={t} className="flex gap-5 rounded-2xl border bg-card p-6">
            <span className="font-display text-3xl text-gold">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <h2 className="text-xl font-semibold">{t}</h2>
              <p className="mt-2 text-muted-foreground">{d}</p>
            </div>
          </li>
        ))}
      </ol>
      <Link to="/planos" className="mt-10 inline-block rounded-full bg-primary px-6 py-3 font-medium text-primary-foreground">Ver os planos</Link>
    </section>
  );
}
