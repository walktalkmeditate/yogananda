const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
const LUNAR_MONTH = 29.530588853 * 86_400_000;

/** Where the moon is in its month: 0 new, 0.25 first quarter, 0.5 full. */
export function moonPhase(date: Date): number {
  const months = (date.getTime() - NEW_MOON) / LUNAR_MONTH;
  return months - Math.floor(months);
}

/**
 * The last full moon of a month, to within the hour.
 * The mean moon corrected by its largest terms (Meeus, Astronomical Algorithms, chapter 49).
 */
export function fullMoonIn(year: number, month: number): Date {
  const nextMonth = Date.UTC(year, month, 1);
  let k = Math.ceil((nextMonth - NEW_MOON) / LUNAR_MONTH) + 0.5;
  while (fullMoon(k) >= nextMonth) k -= 1;
  return new Date(fullMoon(k));
}

function fullMoon(k: number): number {
  const rad = Math.PI / 180;
  const t = k / 1236.85;
  const sun = (2.5534 + 29.1053567 * k) * rad;
  const moon = (201.5643 + 385.81693528 * k + 0.0107582 * t * t) * rad;
  const node = (160.7108 + 390.67050284 * k) * rad;
  const days =
    2451550.09766 + 29.530588861 * k +
    -0.40614 * Math.sin(moon) + 0.17302 * Math.sin(sun) + 0.01614 * Math.sin(2 * moon) +
    0.01043 * Math.sin(2 * node) + 0.00734 * Math.sin(moon - sun) - 0.00515 * Math.sin(moon + sun) +
    0.00209 * Math.sin(2 * sun);
  const dynamicalTimeMs = 72_000;
  return (days - 2440587.5) * 86_400_000 - dynamicalTimeMs;
}
