/** A lamp a visitor set out, kept only on their own device. */
export interface Offering {
  master: string;
  /** When, in milliseconds. */
  at: number;
}

export const OFFERED_AT_MOST = 8;
const BURNS_FOR_MS = 12 * 3_600_000;

export function setAfloat(offerings: Offering[], master: string, now: number): Offering[] {
  return [...offerings.filter((lamp) => now - lamp.at < BURNS_FOR_MS), { master, at: now }];
}

export interface Afloat {
  /** Seconds since it was set out. */
  age: number;
  /** From 0 to 1, its own for as long as it burns, so lamps don't gather in one spot. */
  place: number;
}

/** The lamps still burning at one altar, newest last. */
export function lampsAt(offerings: Offering[], master: string, now: number): Afloat[] {
  return offerings
    .filter((lamp) => lamp.master === master && now - lamp.at < BURNS_FOR_MS)
    .slice(-OFFERED_AT_MOST)
    .map((lamp) => ({ age: Math.max(0, now - lamp.at) / 1000, place: ((lamp.at / 1000) * 0.618034) % 1 }));
}
