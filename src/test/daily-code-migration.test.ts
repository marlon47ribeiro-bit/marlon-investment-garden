import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("daily-code publication and redemption migration", () => {
  const migration = readFileSync(
    "drizzle/migrations/0050_repair_daily_code_publication_and_redemption.sql",
    "utf8",
  );

  it("keeps the publishing RPC volatile because it updates the daily-code row", () => {
    expect(migration).toContain("FUNCTION public.published_daily_code()");
    expect(migration).toContain("VOLATILE");
    expect(migration).toContain("UPDATE public.daily_codes");
    expect(migration).toContain("time '10:00'");
  });

  it("checks account access and serializes redemptions against the shared daily limit", () => {
    expect(migration).toContain("PERFORM public.assert_account_access()");
    expect(migration).toContain("pg_advisory_xact_lock(hashtextextended('daily_code_' || _today.code_date::text, 0))");
    expect(migration).toContain("count(*) FROM public.code_rewards WHERE code_date = _today.code_date) >= 50");
    expect(migration).toContain("_today.published_at IS NULL");
  });
});
