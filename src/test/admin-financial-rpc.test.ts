import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("financial admin mutations", () => {
  it("uses security RPCs instead of direct table updates", () => {
    const investments = readFileSync("src/lib/investments.functions.ts", "utf8");
    const withdrawals = readFileSync("src/lib/saques.functions.ts", "utf8");

    expect(investments).toContain("rpc(\"admin_set_investment_status\"");
    expect(withdrawals).toContain("rpc(\"admin_set_withdrawal_status\"");
    expect(investments).not.toMatch(/\.from\("investments"\)[\s\S]*\.update\(/);
    expect(withdrawals).not.toMatch(/\.from\("withdrawals"\)[\s\S]*\.update\(/);
  });
});
