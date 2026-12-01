import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const component = readFileSync("src/components/AvisoTaxaSaque.tsx", "utf8");

describe("withdrawal fee notice on relevant pages", () => {
  it("shows the fee notice on withdrawals, wallet, plans, and roulette pages", () => {
    expect(component).toContain('"/saques", "/carteira", "/planos", "/roleta"');
    expect(component).toContain("TAXA_SAQUE");
    expect(component).toContain("Taxa de saque vigente:");
    expect(component).toContain("R$ 100,00");
    expect(component).toContain("R$ 20,00");
    expect(component).toContain("R$ 80,00");
  });
});
