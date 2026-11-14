import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0013_paid_withdrawal_banner.sql", "utf8");
describe("paid withdrawal banner privacy", () => {
  it("returns only client code and paid net amount", () => {
    expect(sql).toContain("RETURNS TABLE(client_code text, amount numeric)");
    expect(sql).toContain("SELECT p.code, w.net_amount");
    expect(sql).toContain("WHERE w.status='pago'");
    expect(sql).not.toMatch(/SELECT\s+\*/i);
  });
  it("requires a client session and never grants access to private base tables", () => {
    expect(sql).toContain("IF auth.uid() IS NULL THEN RAISE EXCEPTION");
    expect(sql).toContain("FROM PUBLIC, anon");
    expect(sql).not.toMatch(/GRANT\s+SELECT/i);
  });
});