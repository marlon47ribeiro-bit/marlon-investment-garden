import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("daily code anytime publication and redemption migration", () => {
  const migration = readFileSync("drizzle/migrations/0053_daily_code_anytime_redemption.sql", "utf8");

  it("publishes the code without a time-of-day restriction", () => {
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.published_daily_code()");
    expect(migration).toContain("published_at = COALESCE(published_at, clock_timestamp())");
    expect(migration).not.toContain("time '10:00'");
  });

  it("allows anytime redemption while retaining per-day caps and access controls", () => {
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.redeem_daily_code(_code text)");
    expect(migration).toContain("hashtextextended('daily_code_' || _today::text, 0)");
    expect(migration).toContain("count(*) FROM public.code_rewards WHERE code_date = _today) >= 50");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.redeem_daily_code(text) TO authenticated");
    expect(migration).not.toContain("time '10:00'");
  });
});
