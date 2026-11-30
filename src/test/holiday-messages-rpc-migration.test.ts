import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("holiday messages RPC migration", () => {
  const migration = readFileSync(
    "drizzle/migrations/0051_repair_holiday_messages_rpc.sql",
    "utf8",
  );

  it("uses the exact parameter names required by the server function", () => {
    expect(migration).toContain("_christmas_message text");
    expect(migration).toContain("_new_year_message text");
    expect(migration).toContain("_christmas_enabled boolean");
    expect(migration).toContain("_new_year_enabled boolean");
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.set_holiday_messages(");
  });

  it("keeps message publishing admin-only and refreshes the PostgREST schema cache", () => {
    expect(migration).toContain("NOT public.has_role(auth.uid(), 'admin')");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.set_holiday_messages(text, text, boolean, boolean) TO authenticated, service_role");
    expect(migration).toContain("NOTIFY pgrst, 'reload schema'");
  });
});
