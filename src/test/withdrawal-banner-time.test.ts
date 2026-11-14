import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { horarioPagamento } from "@/lib/withdrawal-banner";

const sql = readFileSync("drizzle/migrations/0015_paid_withdrawal_banner_payment_time.sql", "utf8");

describe("withdrawal payment time", () => {
  it("uses São Paulo time regardless of the viewer timezone", () => {
    expect(horarioPagamento("2026-11-14T08:54:00Z")).toBe("05:54");
    expect(horarioPagamento("2026-11-14T03:00:00Z")).toBe("00:00");
  });
  it("does not invent a payment time for missing or invalid dates", () => {
    expect(horarioPagamento(null)).toBeNull();
    expect(horarioPagamento("invalid")).toBeNull();
  });
  it("exposes only paid code, net amount and actual processing time to signed-in users", () => {
    expect(sql).toContain("RETURNS TABLE(client_code text, amount numeric, paid_at timestamptz)");
    expect(sql).toContain("SELECT p.code, w.net_amount, w.processed_at");
    expect(sql).toContain("WHERE w.status='pago'");
    expect(sql).toContain("IF auth.uid() IS NULL THEN RAISE EXCEPTION");
    expect(sql).toContain("FROM PUBLIC, anon");
    expect(sql).not.toMatch(/GRANT\s+SELECT|SELECT\s+\*/i);
  });
});