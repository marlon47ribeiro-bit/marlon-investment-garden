export const PLATFORM_STARTED_AT = "2026-11-10T17:00:00-03:00";

/** Elapsed time since launch, not a measurement of uninterrupted availability. */
export function platformAge(now: Date) {
  const elapsed = Math.max(0, Math.floor((now.getTime() - Date.parse(PLATFORM_STARTED_AT)) / 1000));
  return {
    days: Math.floor(elapsed / 86400),
    hours: Math.floor((elapsed % 86400) / 3600),
    minutes: Math.floor((elapsed % 3600) / 60),
    seconds: elapsed % 60,
  };
}