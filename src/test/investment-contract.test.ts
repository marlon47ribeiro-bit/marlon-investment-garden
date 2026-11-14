import { describe, expect, it } from "vitest";
import { investmentTerms } from "@/lib/investment-contract";
import { terminoPlano } from "@/lib/admin-investments";
import { readFileSync } from "node:fs";

describe("investment contract preservation", () => {
  it("keeps a purchased 30-day term and rate despite the current 20-day catalog", () => {
    const investment = { plan_id: "pos-fixado", contracted_duration_days: 30, contracted_annual_rate: 9.5, contracted_plan_name: "Plano Pós-fixado", status: "ativo", confirmed_at: "2026-11-01T12:00:00Z", amount: 20 };
    expect(investmentTerms(investment)?.liquidezDias).toBe(30);
    expect(investmentTerms(investment)?.taxaAnual).toBe(9.5);
    expect(terminoPlano(investment)?.toISOString()).toBe("2026-12-01T12:00:00.000Z");
    expect(investment.amount).toBe(20);
  });
  it("uses 20-day terms for a newly purchased daily plan", () => {
    expect(investmentTerms({ plan_id: "pos-fixado-flexivel", contracted_duration_days: 20, contracted_annual_rate: 9.5 })?.liquidezDias).toBe(20);
  });
  it("freezes principal and plan terms on updates and uses contracted earnings duration", () => {
    const sql = readFileSync("drizzle/migrations/0020_freeze_investment_contract_terms.sql", "utf8");
    expect(sql).toContain("NEW.amount IS DISTINCT FROM OLD.amount");
    expect(sql).toContain("NEW.contracted_duration_days IS DISTINCT FROM OLD.contracted_duration_days");
    expect(sql).toContain("NEW.contracted_annual_rate IS DISTINCT FROM OLD.contracted_annual_rate");
    expect(sql).toContain("+ _inv.contracted_duration_days");
    expect(sql).not.toContain("UPDATE public.investment_earnings");
  });
});