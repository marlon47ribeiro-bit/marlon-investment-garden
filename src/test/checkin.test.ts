import { describe, expect, it } from "vitest";
import { CHECKIN_MAX, CHECKIN_MIN, proximoCheckin } from "@/lib/checkin";

describe("check-in diário", () => {
  it("bônus vai de R$ 0,50 a R$ 2,00", () => {
    expect(CHECKIN_MIN).toBe(0.5);
    expect(CHECKIN_MAX).toBe(2);
  });
  it("libera o primeiro check-in na hora", () => {
    expect(proximoCheckin(null)).toBeNull();
  });
  it("bloqueia antes de 24 horas", () => {
    const agora = new Date("2026-11-04T12:00:00Z");
    expect(proximoCheckin("2026-11-03T12:00:01Z", agora)?.toISOString()).toBe("2026-11-04T12:00:01.000Z");
  });
  it("libera depois de 24 horas", () => {
    const agora = new Date("2026-11-04T12:00:00Z");
    expect(proximoCheckin("2026-11-03T12:00:00Z", agora)).toBeNull();
  });
});
