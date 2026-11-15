import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0023_admin_account_bans_and_plan_cancellation.sql", "utf8");
const cancel = sql.split("CREATE FUNCTION public.cancel_customer_plan")[1]?.split("CREATE FUNCTION public.guard_cancelled_investment")[0] ?? "";

describe("account bans and cancellation permissions", () => {
  it("protects administrators and denies client execution of ban recording", () => {
    expect(sql).toContain("public.has_role(_user_id,'admin') OR _user_id=_actor");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.record_account_ban(uuid,boolean,text,uuid) FROM PUBLIC,anon,authenticated");
  });
  it("blocks previous sessions in RLS and financial RPCs", () => {
    expect(sql).toContain("AS RESTRICTIVE FOR ALL TO authenticated USING(public.account_access_allowed())");
    expect(sql).toContain("BEGIN PERFORM public.assert_account_access();");
  });
  it("cancels only with admin authorization without overwriting financial values", () => {
    expect(cancel).toContain("NOT public.has_role(auth.uid(),'admin')");
    expect(cancel).toContain("SET cancelled_at=clock_timestamp(),cancelled_by=auth.uid(),cancellation_reason=trim(_reason)");
    expect(cancel).not.toMatch(/SET\s+(amount|status|confirmed_at|contracted_\w+)/);
    expect(cancel).not.toMatch(/DELETE FROM|UPDATE public\.(withdrawals|investment_earnings)/);
    expect(cancel).toContain("INSERT INTO public.admin_account_actions");
  });
  it("blocks future credits and redemptions for cancelled plans", () => {
    expect(sql).toContain("guard_cancelled_earning BEFORE INSERT ON public.investment_earnings");
    expect(sql).toContain("guard_cancelled_redemption BEFORE INSERT ON public.withdrawals");
    expect(sql).toContain("IF _cancelled IS NOT NULL THEN RAISE EXCEPTION");
  });
});