import { describe, expect, it } from "vitest";
import { planoExpirado, terminoPlano } from "@/lib/admin-investments";
import { PLANOS } from "@/lib/planos";
import { dataPagamento, horarioPagamento } from "@/lib/withdrawal-banner";

describe("admin plan grouping", () => {
  it("shows the free plan's three-day expiry in Brasília across a UTC date boundary", () => {
    const end = terminoPlano({ plan_id: "gratis-3", status: "ativo", confirmed_at: "2026-11-15T01:58:00Z" });
    const iso = end?.toISOString() ?? null;
    expect(iso).toBe("2026-11-18T01:58:00.000Z");
    expect(dataPagamento(iso)).toBe("17/11/2026");
    expect(horarioPagamento(iso)).toBe("22:58");
  });
  for (const plan of PLANOS) {
    it(`detects expiry for ${plan.id} at the contracted end`, () => {
      const investment = { plan_id: plan.id, status: "ativo", confirmed_at: "2026-11-01T12:00:00Z", contracted_duration_days: plan.liquidezDias };
      const end = Date.parse(investment.confirmed_at) + plan.liquidezDias * 86_400_000;
      expect(planoExpirado(investment, new Date(end - 1))).toBe(false);
      expect(planoExpirado(investment, new Date(end))).toBe(true);
      expect(investment.status).toBe("ativo");
    });
  }
  it("keeps historical contracted duration rather than the current catalog duration", () => {
    const investment = { plan_id: "pos-fixado", status: "ativo", confirmed_at: "2026-11-01T12:00:00Z", contracted_duration_days: 30 };
    expect(planoExpirado(investment, new Date("2026-11-21T12:00:00Z"))).toBe(false);
    expect(planoExpirado(investment, new Date("2026-12-01T12:00:00Z"))).toBe(true);
  });
  for (const [plan_id, days] of [["gratis-3", 3], ["ciclo-7", 7], ["ciclo-15", 15], ["ciclo-30", 30], ["pos-fixado", 20]] as const) {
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