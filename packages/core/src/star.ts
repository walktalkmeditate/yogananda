/** In seconds: how long to be still before it starts to open, how long that takes, how long it stays, and how often. */
const [WAITS, OPENS, STAYS, CLOSES, EVERY] = [45, 20, 180, 30, 600];

/** How far the star over the altar of five is open for someone who has been still this many seconds, 0 to 1. */
export function starInStillness(still: number): number {
  if (still === Infinity) return 1;
  const since = (still % EVERY) - WAITS;
  return Math.min(1, Math.max(0, Math.min(since / OPENS, (OPENS + STAYS + CLOSES - since) / CLOSES)));
}
