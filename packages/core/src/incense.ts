/** A stick of incense that times a sitting, as real ones have in temples. Kept only on the visitor's own device. */
export interface Stick {
  /** When it was lit, in milliseconds. */
  at: number;
  /** How long it burns, by the length it was broken to. */
  minutes: number;
}

/** In minutes: the shortest stick, a whole one, where they break, and the one that stands there first. */
export const STICK = { least: 5, whole: 60, every: 5, first: 20 };
const MINUTE_MS = 60_000;

/** How much of it is left to burn, in minutes. */
export function leftOf({ at, minutes }: Stick, now: number): number {
  return Math.min(minutes, Math.max(0, minutes - (now - at) / MINUTE_MS));
}

/** The minutes it burns if it is broken at this height, 0 to 1 of a whole one. Broken at the foot, nothing is left. */
export function breakAt(height: number): number {
  const minutes = Math.round((height * STICK.whole) / STICK.every) * STICK.every;
  return Math.min(STICK.whole, Math.max(0, minutes));
}

const FIVES = ["a few", "five", "ten", "fifteen", "twenty", "twenty-five", "thirty", "thirty-five", "forty", "forty-five", "fifty", "fifty-five"];

export function inWords(minutes: number): string {
  const fives = Math.round(minutes / 5);
  return fives >= FIVES.length ? "an hour" : `${FIVES[fives]} minutes`;
}

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Nothing rings when it is out. The light on the altar rises, so that closed eyes can tell. 0 to 1, by seconds since. */
export function lightAfter(seconds: number): number {
  return smooth(0, 9, seconds) * (1 - smooth(16, 32, seconds));
}
