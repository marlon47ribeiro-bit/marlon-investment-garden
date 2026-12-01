import { useRouterState } from "@tanstack/react-router";
import { TAXA_SAQUE } from "@/lib/saques";

const paginasComTaxa = new Set(["/saques", "/carteira", "/planos", "/roleta"]);

export function AvisoTaxaSaque() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (!paginasComTaxa.has(pathname)) return null;

  const percentual = new Intl.NumberFormat("pt-BR", {
    style: "percent",
    maximumFractionDigits: 0,
  }).format(TAXA_SAQUE);

  return (
    <aside
      aria-label="Taxa de saque vigente"
      className="mx-auto mt-4 max-w-6xl rounded-xl border border-gold/40 bg-accent/70 px-4 py-3 text-sm text-accent-foreground"
    >
      <strong>Taxa de saque vigente: {percentual}.</strong>{" "}
      A taxa é descontada do valor solicitado. Exemplo: em um saque de R$ 100,00, a taxa é R$ 20,00 e o valor líquido é R$ 80,00.
    </aside>
  );
}
