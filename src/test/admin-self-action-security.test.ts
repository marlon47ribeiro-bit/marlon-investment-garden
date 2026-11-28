import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("admin self-action protection", () => {
  const sql = readFileSync("drizzle/migrations/0049_admin_self_action_protection.sql", "utf8");

  it("adds RPC checks preventing administrators from processing their own investments", () => {
    expect(sql).toContain("admin_set_investment_status");
    expect(sql).toContain("_row.user_id = _admin_id");
  });

  it("adds RPC checks preventing administrators from processing their own withdrawals", () => {
    expect(sql).toContain("admin_set_withdrawal_status");
    expect(sql).toContain("_row.status <> 'pendente'");
  });

  it("removes broad direct update access and stale permissive policies", () => {
    expect(sql).toContain("REVOKE UPDATE ON public.investments");
    expect(sql).toContain("REVOKE UPDATE ON public.withdrawals");
    expect(sql).toContain('DROP POLICY IF EXISTS "Admin update" ON public.investments');
  });
});
