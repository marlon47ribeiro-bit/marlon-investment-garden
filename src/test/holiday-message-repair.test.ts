import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("drizzle/migrations/0052_repair_holiday_message_publishing.sql", "utf8");

describe("holiday message RPC repair", () => {
  it("keeps holiday-message editing and reads restricted to administrators", () => {
    expect(migration).toContain("NOT public.has_role(auth.uid(), 'admin')");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.set_holiday_messages(text, text, boolean, boolean) TO authenticated, service_role");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.holiday_messages_admin() TO authenticated, service_role");
  });

  it("allows clearing a message only while its publication is disabled", () => {
    expect(migration).toContain("_christmas_enabled AND (_christmas_message IS NULL");
    expect(migration).toContain("_new_year_enabled AND (_new_year_message IS NULL");
    expect(migration).toContain("holiday_message_for_today()");
  });
});
