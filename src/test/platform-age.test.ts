import { describe, expect, it } from "vitest";
import { platformAge } from "@/lib/platform-age";

describe("time since platform launch", () => {
  it("starts on November 10 at 17:00 Brasília, not UTC", () => {
    expect(platformAge(new Date("2026-11-10T20:00:00Z"))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
    expect(platformAge(new Date("2026-11-10T20:01:00Z"))).toEqual({ days: 0, hours: 0, minutes: 1, seconds: 0 });
  });
  it("counts completed days and remaining hours and minutes", () => {
    expect(platformAge(new Date("2026-11-14T09:29:00Z"))).toEqual({ days: 3, hours: 13, minutes: 29, seconds: 0 });
  });
  it("never shows negative time before launch", () => {
    expect(platformAge(new Date("2026-11-10T19:59:00Z"))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
  it("rolls minutes into hours and hours into days", () => {
    expect(platformAge(new Date("2026-11-11T19:59:59Z"))).toEqual({ days: 0, hours: 23, minutes: 59, seconds: 59 });
    expect(platformAge(new Date("2026-11-11T20:00:00Z"))).toEqual({ days: 1, hours: 0, minutes: 0, seconds: 0 });
  });
  it("counts whole seconds and rolls over into the next minute", () => {
    expect(platformAge(new Date("2026-11-10T20:00:59.999Z"))).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 59 });
    expect(platformAge(new Date("2026-11-10T20:01:00Z"))).toEqual({ days: 0, hours: 0, minutes: 1, seconds: 0 });
  });
});