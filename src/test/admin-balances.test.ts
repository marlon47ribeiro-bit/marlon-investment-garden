import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const sql = readFileSync("drizzle/migrations/0022_admin_customer_balances_realtime.sql", "utf8");
describe("administrator balances access", () => {
  it("requires an authenticated administrator before returning customer balances", () => {
    expect(sql.indexOf("NOT public.has_role(auth.uid(),'admin')")).toBeGreaterThan(-1);
    expect(sql.indexOf("RAISE EXCEPTION 'Acesso negado.'")).toBeLessThan(sql.indexOf("RETURN QUERY"));
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.admin_customer_balances() FROM PUBLIC,anon");
  });
  it("keeps admin notifications private and empty", () => {
    expect(sql).toContain("realtime.send('{}'::jsonb,'balance-changed','admin-balances:'||_admin::text,true)");
    expect(sql).toContain("realtime.topic()='admin-balances:'||auth.uid()::text AND public.has_role(auth.uid(),'admin')");
  });
});