import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0011_restrict_financial_permissions.sql", "utf8");
const balance = readFileSync("drizzle/migrations/0012_atomic_withdrawal_balance.sql", "utf8");
describe("financial permissions", () => {
  it("applies investment row permissions to paid-plan queries", () => {
    const helper = sql.split("CREATE OR REPLACE FUNCTION public.credit_daily_earning")[0];
    expect(helper).toContain("SECURITY INVOKER");
    expect(helper).not.toContain("SECURITY DEFINER");
    expect(helper).toContain("FROM PUBLIC, anon");
  });
  it("rejects self-credit before writing earnings and retains admin checks", () => {
    expect(sql).toContain("NOT public.has_role(auth.uid(),'admin')");
    const check = sql.indexOf("IF _inv.user_id = auth.uid() THEN RAISE EXCEPTION");
    expect(check).toBeGreaterThan(-1);
    expect(check).toBeLessThan(sql.indexOf("INSERT INTO public.investment_earnings"));
  });
  it("uses one owner-only complete balance for display and withdrawal", () => {
    expect(balance).toContain("_uid uuid:=auth.uid()");
    expect(balance).toContain("investment_id IS NULL AND status IN ('pendente','pago')");
    expect(balance).toContain("_balance:=public.my_withdrawal_balance()");
    expect(balance).not.toMatch(/LIMIT\s+100/i);
    expect(balance).toContain("spun_at IS NOT NULL");
  });
});