const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const LUNAR_MONTH = 29.530588853 * 86_400_000;

/** Where the moon is in its month: 0 new, 0.25 first quarter, 0.5 full. */
export function moonPhase(date: Date): number {
  const months = (date.getTime() - NEW_MOON) / LUNAR_MONTH;
  return months - Math.floor(months);
}
