import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { createIdentityCacheGuard } from "@/lib/auth-cache";

describe("account isolation", () => {
  it("never carries a R$ 180 balance into another client's session", () => {
    const client = new QueryClient();
    const guard = createIdentityCacheGuard(client);
    guard("first-client");
    client.setQueryData(["saldo-saque"], 180);
    expect(guard("second-client")).toBe(true);
    expect(client.getQueryData(["saldo-saque"])).toBeUndefined();
  });
  it("clears privileged cached data on sign-out but not same-user refresh", () => {
    const client = new QueryClient();
    const guard = createIdentityCacheGuard(client);
    guard("admin");
    client.setQueryData(["isAdmin"], true);
    expect(guard("admin")).toBe(false);
    expect(client.getQueryData(["isAdmin"])).toBe(true);
    guard(null);
    expect(client.getQueryData(["isAdmin"])).toBeUndefined();
  });
});