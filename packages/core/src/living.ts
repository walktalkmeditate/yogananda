/** One slow breath, in seconds, as someone breathes who sits still. Everything on an altar shares it. */
export const BREATH_S = 11;

/** How far in the breath is, 0 to 1. */
export const breath = (time: number): number => 0.5 - 0.5 * Math.cos((time / BREATH_S) * 2 * Math.PI);

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** In seconds: how often a page turns by itself, and how long that takes. */
const [TURNS_EVERY, TURNS_FOR] = [21, 3];

/** How far a page of the open book has turned just now, 0 to 1. Then it is the next one's turn. */
export const pageTurn = (time: number): number => smooth(TURNS_EVERY - TURNS_FOR, TURNS_EVERY, time % TURNS_EVERY);

/** In seconds after the touch: when a wonder is whole, when it begins to go, and when it has given way to what comes after, which goes too. */
const [WHOLE, STAYS, GONE, AFTER_GOES, OVER] = [2, 11, 13, 24, 28];

/** How long a wonder lasts. One that gives way to something else lasts until that is gone too. */
export const wonderLasts = (hasAfter: boolean): number => (hasAfter ? OVER : GONE);

/** When a wonder changes where nothing may move, so that a still page is drawn again then. */
export const STILL_TURNS_S = [GONE, OVER];

/** How far a wonder on an altar has come, and what comes after it, each 0 to 1. Where it must be still, each is there or it isn't. */
export function wonder(since: number | undefined, still = false): { full: number; after: number } {
  if (since === undefined) return { full: 0, after: 0 };
  if (still) return { full: since < GONE ? 1 : 0, after: since >= GONE && since < OVER ? 1 : 0 };
  return { full: smooth(0, WHOLE, since) * (1 - smooth(STAYS, GONE, since)), after: smooth(STAYS, GONE, since) * (1 - smooth(AFTER_GOES, OVER, since)) };
}
