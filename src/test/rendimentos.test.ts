import { describe, expect, it } from "vitest";
import { DIAS_GRATIS, fimPlanoGratis, rendimentoDisponivel, taxaResgatePlano, temPlanoPago, validarRendimento } from "@/lib/rendimentos";
import { calcularSaldoDisponivel, validarSaque } from "@/lib/saques";
import { getPlano } from "@/lib/planos";

const inv = { id: "a", plan_id: "ciclo-7", amount: 30, status: "ativo", confirmed_at: "2026-11-01T12:00:00Z" };
describe("rendimentos e plano grátis", () => {
  it("plano grátis custa zero e dura 3 dias", () => {
    expect(getPlano("gratis-3")?.min).toBe(0);
    expect(getPlano("gratis-3")?.max).toBe(0);
    expect(DIAS_GRATIS).toBe(3);
    expect(fimPlanoGratis("2026-11-01T12:00:00Z").toISOString()).toBe("2026-11-04T03:00:00.000Z");
  });
  it("requires a confirmed paid plan, not a free or pending plan", () => {
    expect(temPlanoPago([{ ...inv, plan_id: "gratis-3", amount: 0 }])).toBe(false);
    expect(temPlanoPago([{ ...inv, status: "pendente" }])).toBe(false);
    expect(temPlanoPago([{ ...inv, confirmed_at: null }])).toBe(false);
    expect(temPlanoPago([inv])).toBe(true);
    expect(validarSaque({ valor: 10, saldo: 50, chavePix: "teste@exemplo.com", agora: new Date("2026-11-09T17:00:00Z"), planoPago: false })).not.toBeNull();
  });
  it("charges 20% on redemption of all plans, including cycles", () => {
    expect(taxaResgatePlano("pos-fixado", 30)).toBe(6);
    expect(taxaResgatePlano("ciclo-7", 30)).toBe(6);
    expect(taxaResgatePlano("ciclo-15", 50)).toBe(10);
    expect(taxaResgatePlano("ciclo-30", 150)).toBe(30);
  });
  it.each([["ciclo-7", "2026-11-08T12:00:00Z"], ["ciclo-15", "2026-11-16T12:00:00Z"], ["ciclo-30", "2026-12-01T12:00:00Z"]])("releases earnings for %s at the end of the cycle", (plan_id, date) => {
    const r = { investment_id: "a", amount: 5, earning_date: "2026-11-01" };
    expect(rendimentoDisponivel(r, [{ ...inv, plan_id }], new Date(new Date(date).getTime() - 1))).toBe(false);
    expect(rendimentoDisponivel(r, [{ ...inv, plan_id }], new Date(date))).toBe(true);
  });
  it("releases earnings daily for plans without a cycle", () => {
    expect(rendimentoDisponivel({ investment_id: "a", amount: 5, earning_date: "2026-11-01" }, [{ ...inv, plan_id: "pos-fixado" }], new Date("2026-11-01T12:00:00Z"))).toBe(true);
  });
  it("sums earnings without subtracting principal redemptions from the bonus balance", () => {
    expect(calcularSaldoDisponivel([{ amount: 10, paid: false }], [{ amount: 30, status: "pendente", investment_id: "a" }, { amount: 10, status: "pendente" }], [{ amount: 15 }])).toBe(15);
  });
  it("accepts positive earnings and rejects zero or invalid precision", () => {
    expect(validarRendimento(2.55)).toBeNull();
    expect(validarRendimento(0)).not.toBeNull();
    expect(validarRendimento(1.001)).not.toBeNull();
  });
});
