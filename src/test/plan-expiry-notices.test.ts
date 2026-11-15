import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const sql = readFileSync("drizzle/migrations/0029_private_plan_expiry_notices.sql", "utf8");
describe("private expiry notifications", () => {
  it("reads only the caller's uncancelled confirmed contracts including free plans", () => {
    expect(sql).toContain("i.user_id=auth.uid() AND i.status='ativo' AND i.cancelled_at IS NULL");
    expect(sql).toContain("i.confirmed_at+make_interval(days=>i.contracted_duration_days)");
    expect(sql).not.toContain("plan_id<>'gratis-3'");
  });
  it("acknowledges only already-expired owned plans once", () => {
    expect(sql).toContain("i.id=_investment_id AND i.user_id=auth.uid()");
    expect(sql).toContain("<=clock_timestamp()");
    expect(sql).toContain("ON CONFLICT(investment_id) DO NOTHING");
  });
  it("keeps acknowledgements private and financial tables unchanged", () => {
    expect(sql).toContain("USING(user_id=auth.uid() AND public.account_access_allowed())");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.mark_plan_expiry_read(uuid) FROM PUBLIC,anon");
    expect(sql).not.toMatch(/UPDATE public.investments|INSERT INTO public.withdrawals|INSERT INTO public.investment_earnings/);
  });
});