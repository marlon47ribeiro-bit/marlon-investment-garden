import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("20% withdrawal fee migration", () => {
  const migration = readFileSync("drizzle/migrations/0051_withdrawal_fee_20.sql", "utf8");

  it("updates both withdrawal RPCs and guards against unexpected definitions", () => {
    expect(migration).toContain("public.request_withdrawal(numeric,text)");
    expect(migration).toContain("public.request_investment_redemption(uuid,text)");
    expect(migration).toContain("replace(_definition, '0.14', '0.20')");
    expect(migration).toContain("IF _matches <> 1");
  });
});
