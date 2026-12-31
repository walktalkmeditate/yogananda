import type { Point } from "./air.ts";

/** A lamp a visitor set out, kept only on their own device. */
export interface Offering {
  master: string;
  /** When, in milliseconds. */
  at: number;
  /** Which of the altar's places it took. No two lamps burning there share one. */
  slot: number;
  /** Where the visitor let it go, as that altar's scene measures. Without it, the lamp finds its own place. */
  where?: Point;
}

export const OFFERED_AT_MOST = 8;
export const BURNS_FOR_MS = 12 * 3_600_000;

/** Sets one more lamp. On a full altar the oldest gives up its place. */
export function setLamp(offerings: Offering[], master: string, now: number, where?: Point): Offering[] {
  const burning = offerings.filter((lamp) => now - lamp.at < BURNS_FOR_MS);
  const here = burning.filter((lamp) => lamp.master === master);
  const kept = here.length < OFFERED_AT_MOST ? burning : burning.filter((lamp) => lamp !== here[0]);
  const taken = new Set(kept.filter((lamp) => lamp.master === master).map(({ slot }) => slot));
  let slot = 0;
  while (taken.has(slot)) slot += 1;
  return [...kept, { master, at: now, slot, ...(where && { where }) }];
}

export interface Afloat {
  /** Seconds since it was set out. */
  age: number;
  slot: number;
  where?: Point;
}

/** The lamps still burning at one altar, newest last. */
export function lampsAt(offerings: Offering[], master: string, now: number): Afloat[] {
  return offerings
    .filter((lamp) => lamp.master === master && now - lamp.at < BURNS_FOR_MS)
    .map(({ at, slot, where }) => ({ age: Math.max(0, now - at) / 1000, slot, ...(where && { where }) }));
}
