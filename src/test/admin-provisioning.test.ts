import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sql = readFileSync("drizzle/migrations/0010_disable_email_admin_self_promotion.sql", "utf8");

describe("administrator provisioning", () => {
  it("removes the signup and email-change administrator trigger", () => {
    expect(sql).toContain("DROP TRIGGER IF EXISTS on_auth_user_admin_email ON auth.users;");
    expect(sql).not.toMatch(/CREATE\s+TRIGGER/i);
  });

  it("leaves the legacy function inert even if invoked by an older trigger", () => {
    const body = sql.split("AS $$")[1]?.split("$$;")[0];
    expect(body?.trim()).toBe("BEGIN\n  RETURN NEW;\nEND;");
    expect(sql).toContain("SECURITY INVOKER");
    expect(sql).toContain("REVOKE ALL ON FUNCTION public.grant_admin_by_email() FROM PUBLIC, anon, authenticated;");
  });

  it("preserves existing authorized administrator roles", () => {
    expect(sql).not.toMatch(/(?:DELETE\s+FROM|UPDATE|TRUNCATE(?:\s+TABLE)?)\s+public\.user_roles/i);
  });
});