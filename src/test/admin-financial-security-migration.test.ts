import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("consolidated admin financial security migration", () => {
  const migration = readFileSync(
    "drizzle/migrations/0051_consolidate_admin_financial_security.sql",
    "utf8",
  );

  it("is a forward-only migration that does not rename migration 0049", () => {
    expect(migration).toContain("0051_consolidate_admin_financial_security");
    expect(migration).not.toContain("RENAME MIGRATION");
  });

  it("blocks administrators from approving their own investments and withdrawals", () => {
    expect(migration).toContain("admin_set_investment_status");
    expect(migration).toContain("_row.user_id = _admin_id");
    expect(migration).toContain("admin_set_withdrawal_status");
  });

  it("revokes direct updates and refreshes the PostgREST cache", () => {
    expect(migration).toContain("REVOKE UPDATE ON public.investments");
    expect(migration).toContain("REVOKE UPDATE ON public.withdrawals");
    expect(migration).toContain("NOTIFY pgrst, 'reload schema'");
  });
});
