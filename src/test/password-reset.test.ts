import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isRecoveryVisit, resetRedirectUrl, senhaInvalida } from "@/lib/password-reset";

const auth = readFileSync("src/routes/auth.tsx", "utf8");
const reset = readFileSync("src/routes/reset-password.tsx", "utf8");

describe("forgot password flow", () => {
  it("sends the recovery link to the reset-password page on the current origin", () => {
    expect(resetRedirectUrl("https://marvexfinance.app")).toBe("https://marvexfinance.app/reset-password");
    expect(resetRedirectUrl("http://localhost:8080/")).toBe("http://localhost:8080/reset-password");
    expect(auth).toContain("resetPasswordForEmail(email");
    expect(auth).toContain("redirectTo: resetRedirectUrl(window.location.origin)");
  });
  it("recognizes a recovery visit from both token and authorization-code links", () => {
    expect(isRecoveryVisit("#access_token=abc&type=recovery", "")).toBe(true);
    expect(isRecoveryVisit("#code=xyz&state=1", "")).toBe(true);
    expect(isRecoveryVisit("", "?code=xyz&state=1")).toBe(true);
    expect(isRecoveryVisit("", "")).toBe(false);
    expect(isRecoveryVisit("#_=_", "")).toBe(false);
  });
  it("rejects a new password that is short or not confirmed", () => {
    expect(senhaInvalida("12345", "12345")).toBe("A senha precisa ter pelo menos 6 caracteres.");
    expect(senhaInvalida("123456", "123457")).toBe("As senhas não coincidem.");
    expect(senhaInvalida("123456", "123456")).toBeNull();
  });
  it("updates the password without asking for the current one on the recovery page", () => {
    expect(reset).toContain("supabase.auth.updateUser({ password: senha })");
    expect(reset).not.toContain("current_password");
    expect(reset).not.toContain("signInWithPassword");
  });
});
