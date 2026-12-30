/** In seconds: how long to be still before it begins, how long it takes, how long the light stays, how long the world takes to come back, and how often. */
const [WAITS, MELTS, STAYS, RETURNS, EVERY] = [14, 11, 18, 12, 240];
export const MELTS_FROM_S = WAITS;

/** How far the world has melted into light for someone who has been still this many seconds, 0 to 1. */
export function meltingAt(still: number): number {
  const since = (still === Infinity ? WAITS + MELTS : still % EVERY) - WAITS;
  return Math.min(1, Math.max(0, Math.min(since / MELTS, (MELTS + STAYS + RETURNS - since) / RETURNS)));
}
