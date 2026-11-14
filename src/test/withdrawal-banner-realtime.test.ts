import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0014_realtime_paid_withdrawal_banner.sql", "utf8");
describe("paid withdrawal notifications", () => {
  it("notifies only when a withdrawal becomes paid", () => {
    expect(sql).toContain("NEW.status='pago'");
    expect(sql).toContain("OLD.status IS DISTINCT FROM NEW.status");
    expect(sql).toContain("AFTER INSERT OR UPDATE OF status ON public.withdrawals");
  });
  it("broadcasts no withdrawal data and restricts topics to each user", () => {
    expect(sql).toContain("realtime.send('{}'::jsonb, 'paid-withdrawal'");
    expect(sql).toContain("realtime.topic() = 'paid-withdrawals:' || auth.uid()::text");
    expect(sql).not.toMatch(/to_jsonb\(NEW\)/i);
  });
});