import { describe, expect, it } from "vitest";
import { depositosConfirmados, saquesPagos, totalDepositos, totalSaquesPagos } from "@/lib/admin-totais";

describe("totais do painel do administrador", () => {
  it("soma somente depósitos confirmados e exclui plano grátis e plano promocional", () => {
    const investimentos = [
      { confirmed_at: "2026-11-14T20:00:00Z", amount: 30 },
      { confirmed_at: "2026-11-14T21:00:00Z", amount: 150 },
      { confirmed_at: "2026-11-14T22:00:00Z", amount: 0 }, // plano grátis
      { confirmed_at: null, amount: 50 }, // ainda não confirmado
      { confirmed_at: "2026-12-02T10:00:00Z", amount: 100, promo_bonus_for: "investment-id" }, // bônus grátis
    ];
    expect(depositosConfirmados(investimentos)).toHaveLength(2);
    expect(totalDepositos(investimentos)).toBe(180);
  });

  it("mantém no total planos cancelados que já tiveram o pagamento confirmado", () => {
    const investimentos = [
      { confirmed_at: "2026-11-10T10:00:00Z", amount: 100 },
      { confirmed_at: "2026-11-11T10:00:00Z", amount: 250 },
    ];
    expect(totalDepositos(investimentos)).toBe(350);
  });

  it("soma saques pagos pelo valor líquido, já com a taxa descontada", () => {
    const saques = [
      { status: "pago", net_amount: 86 },
      { status: "pago", net_amount: 25.8 },
      { status: "pendente", net_amount: 43 },
      { status: "recusado", net_amount: 10 },
    ];
    expect(saquesPagos(saques)).toHaveLength(2);
    expect(totalSaquesPagos(saques)).toBe(111.8);
  });
});
