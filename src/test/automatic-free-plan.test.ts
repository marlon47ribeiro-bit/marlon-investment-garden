import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const automatic = readFileSync("drizzle/migrations/0028_automatic_free_plan_on_profile.sql", "utf8");
const original = readFileSync("drizzle/migrations/0004_daily_earnings_free_plan_withdrawal_rules.sql", "utf8");
const contract = readFileSync("drizzle/migrations/0020_freeze_investment_contract_terms.sql", "utf8");

describe("automatic three-day free benefit", () => {
  it("activates the free plan at profile creation without requiring a browser action", () => {
    expect(automatic).toContain("AFTER INSERT ON public.profiles");
    expect(automatic).toContain("VALUES(NEW.user_id,NEW.email,'gratis-3',0,'ativo',clock_timestamp())");
    expect(contract).toContain("WHEN 'gratis-3' THEN 3");
  });
  it("never duplicates or renews a previously received free plan", () => {
    expect(original).toContain("CREATE UNIQUE INDEX investments_one_free_plan ON public.investments(user_id) WHERE plan_id = 'gratis-3'");
    expect(automatic).toContain("ON CONFLICT (user_id) WHERE plan_id='gratis-3' DO NOTHING");
    expect(automatic).not.toMatch(/DO UPDATE/i);
  });
  it("excludes banned accounts and does not expose an arbitrary-user activation function", () => {
    expect(automatic).toContain("SELECT 1 FROM public.account_bans WHERE user_id=NEW.user_id");
    expect(automatic).toContain("RETURNS trigger");
    expect(automatic).toContain("FROM PUBLIC, anon, authenticated");
  });
});