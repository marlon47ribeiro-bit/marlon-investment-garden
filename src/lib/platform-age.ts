export const PLATFORM_STARTED_AT = "2026-11-10T17:00:00-03:00";

/** Elapsed time since launch, not a measurement of uninterrupted availability. */
export function platformAge(now: Date) {
  const elapsed = Math.max(0, Math.floor((now.getTime() - Date.parse(PLATFORM_STARTED_AT)) / 60_000));
  return {
    days: Math.floor(elapsed / 1440),
    hours: Math.floor((elapsed % 1440) / 60),
    minutes: elapsed % 60,
  };
}