import { describe, expect, it } from "vitest";
import { planoExpirado } from "@/lib/admin-investments";

describe("admin plan grouping", () => {
  for (const [plan_id, days] of [["gratis-3", 3], ["ciclo-7", 7], ["ciclo-15", 15], ["ciclo-30", 30], ["pos-fixado", 30]] as const) {
    it(`separates ${plan_id} at its ${days}-day end without changing its status`, () => {
      const investment = { plan_id, status: "ativo", confirmed_at: "2026-11-01T12:00:00Z" };
      const end = Date.parse(investment.confirmed_at) + days * 86_400_000;
      expect(planoExpirado(investment, new Date(end - 1))).toBe(false);
      expect(planoExpirado(investment, new Date(end))).toBe(true);
      expect(investment.status).toBe("ativo");
    });
  }
  it("never expires pending, unconfirmed or unknown plans", () => {
    const now = new Date("2026-12-01T00:00:00Z");
    expect(planoExpirado({ plan_id: "ciclo-7", status: "pendente", confirmed_at: "2026-11-01T00:00:00Z" }, now)).toBe(false);
    expect(planoExpirado({ plan_id: "ciclo-7", status: "ativo", confirmed_at: null }, now)).toBe(false);
    expect(planoExpirado({ plan_id: "unknown", status: "ativo", confirmed_at: "2026-11-01T00:00:00Z" }, now)).toBe(false);
  });
});