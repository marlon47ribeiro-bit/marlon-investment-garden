import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const migration = readFileSync("drizzle/migrations/0049_holiday_site_messages.sql", "utf8");

describe("holiday site messages security and dates", () => {
  it("restricts message editing and admin reads to explicitly authorized admins", () => {
    expect(migration).toContain("NOT public.has_role(auth.uid(),'admin')");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.set_holiday_messages(text,text,boolean,boolean) FROM PUBLIC, anon");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.set_holiday_messages(text,text,boolean,boolean) TO authenticated, service_role");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.holiday_messages_admin() FROM PUBLIC, anon");
  });

  it("only publishes enabled messages on December 25 and January 1 in Sao Paulo", () => {
    expect(migration).toContain("AT TIME ZONE 'America/Sao_Paulo'");
    expect(migration).toContain("12,25");
    expect(migration).toContain("1,1");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.holiday_message_for_today() TO anon, authenticated, service_role");
  });

  it("validates lengths and never grants public table access to platform settings", () => {
    expect(migration).toContain("length(trim(_christmas_message)) NOT BETWEEN 1 AND 1000");
    expect(migration).toContain("length(trim(_new_year_message)) NOT BETWEEN 1 AND 1000");
    expect(migration).not.toContain("GRANT SELECT ON public.platform_settings TO anon");
  });
});
