import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { dataPagamento, horarioPagamento } from "@/lib/withdrawal-banner";

const sql = readFileSync("drizzle/migrations/0026_confirmed_investment_banner.sql", "utf8");
const timedSql = readFileSync("drizzle/migrations/0027_investment_banner_purchase_time.sql", "utf8");
describe("confirmed investment banner privacy and eligibility", () => {
  it("returns only profile ID and invested amount to signed-in allowed accounts", () => {
    expect(sql).toContain("RETURNS TABLE(client_code text, amount numeric)");
    expect(sql).toContain("PERFORM public.assert_account_access()");
    expect(sql).toContain("IF auth.uid() IS NULL THEN RAISE EXCEPTION");
    expect(sql).toContain("FROM PUBLIC, anon");
    expect(sql).toContain("TO authenticated, service_role");
  });
  it("lists only paid confirmed noncancelled investments, newest first", () => {
    expect(sql).toContain("i.status='ativo' AND i.confirmed_at IS NOT NULL AND i.amount>0");
    expect(sql).toContain("i.plan_id<>'gratis-3' AND i.cancelled_at IS NULL");
    expect(sql).toContain("ORDER BY i.confirmed_at DESC, i.id DESC LIMIT 20");
  });
  it("sends private data-free events on confirmation and cancellation", () => {
    expect(sql).toContain("OLD.status IS DISTINCT FROM NEW.status");
    expect(sql).toContain("OLD.cancelled_at IS DISTINCT FROM NEW.cancelled_at");
    expect(sql).toContain("realtime.send('{}'::jsonb, 'confirmed-investment'");
    expect(sql).toContain("realtime.topic() = 'confirmed-investments:' || auth.uid()::text");
    expect(sql).not.toContain("to_jsonb(NEW)");
  });
  it("returns the purchase timestamp, not the later confirmation, without personal fields", () => {
    expect(timedSql).toContain("RETURNS TABLE(client_code text, amount numeric, invested_at timestamptz)");
    expect(timedSql).toContain("SELECT p.code, i.amount, i.created_at");
    expect(timedSql).toContain("i.status='ativo' AND i.confirmed_at IS NOT NULL AND i.amount>0");
    expect(timedSql).toContain("i.plan_id<>'gratis-3' AND i.cancelled_at IS NULL");
    expect(timedSql).toContain("PERFORM public.assert_account_access()");
    expect(timedSql).toContain("IF auth.uid() IS NULL THEN RAISE EXCEPTION");
    expect(timedSql).toContain("FROM PUBLIC, anon");
  });
  it("formats the purchase date and time in Brasília even across a UTC date boundary", () => {
    expect(dataPagamento("2026-11-15T01:42:00Z")).toBe("14/11/2026");
    expect(horarioPagamento("2026-11-15T01:42:00Z")).toBe("22:42");
  });
});