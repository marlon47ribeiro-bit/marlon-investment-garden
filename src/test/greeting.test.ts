import { describe, expect, it } from "vitest";
import { saudacaoBrasilia } from "@/lib/greeting";

describe("saudacaoBrasilia", () => {
  it("uses Brasília time for the morning, afternoon, and night greeting", () => {
    expect(saudacaoBrasilia(new Date("2026-11-28T12:00:00Z"))).toBe("Bom dia");
    expect(saudacaoBrasilia(new Date("2026-11-28T16:00:00Z"))).toBe("Boa tarde");
    expect(saudacaoBrasilia(new Date("2026-11-28T23:00:00Z"))).toBe("Boa noite");
  });
});
