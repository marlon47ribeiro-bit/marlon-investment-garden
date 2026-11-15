import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0026_confirmed_investment_banner.sql", "utf8");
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
});