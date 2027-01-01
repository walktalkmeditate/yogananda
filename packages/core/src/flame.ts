import { noise } from "./air.ts";

/** What sets one flame apart from every other: how long its wick is, how restless and how quick it is, and how often it lets go of a wisp when it might. */
export interface Nature {
  seed: number;
  tall: number;
  restless: number;
  pace: number;
  wisps: number;
}

/** What a flame does by itself just now, whatever the air around it does. */
export interface Living {
  /** How far it leans. */
  sway: number;
  /** How much taller than usual it is, as a share of its height, or how much shorter. */
  stretch: number;
  /** How much brighter than usual. */
  tremble: number;
  /** A wisp that has come loose from its tip, on its way from 0 to 1. At 0 there is none. */
  wisp: number;
}

/** How calm it becomes around someone who sits still. Only now and then does everything gather, and then it is 1. */
export const QUIET = 0.65;
/** How much of its own life is left once everything has gathered in stillness. */
const GATHERED = 0.06;
/** It may stretch, and let go of a wisp, once in each of these, in seconds, and this often it does. */
const [WISP_EVERY_S, WISPS] = [11, 0.27];
const WISP = { rises: 0.55, breaks: 0.12, lasts: 0.65, stretch: 0.32, sinks: 0.14 };
/** The same for a spark that the ghee spits. */
const [SPIT_EVERY_S, SPITS] = [60, 0.2];

const smooth = (t: number): number => {
  const within = Math.min(1, Math.max(0, t));
  return within * within * (3 - 2 * within);
};
/** A number from 0 to 1 that is always the same for the same flame. */
const chance = (seed: number, nth: number): number => {
  const value = Math.sin(seed * 91.73 + nth * 47.31 + 3.7) * 43758.5453;
  return value - Math.floor(value);
};

/** Where many flames burn together, each should let go of `wisps` more seldom. */
export const natureOf = (seed: number, wisps = WISPS): Nature => ({ seed, wisps, tall: 0.92 + 0.17 * chance(seed, 1), restless: 0.75 + 0.55 * chance(seed, 2), pace: 0.8 + 0.45 * chance(seed, 3) });

const clockOf = ({ seed, pace }: Nature, time: number): number => time * pace + (seed % 97) * 31.7;

/** It draws itself up, and lets go: what is left of it is short for a moment. */
function lettingGo(age: number): Pick<Living, "stretch" | "wisp"> {
  if (age < 0) return { stretch: 0, wisp: 0 };
  if (age < WISP.rises) return { stretch: WISP.stretch * smooth(age / WISP.rises), wisp: 0 };
  const since = age - WISP.rises;
  const falls = WISP.stretch - (WISP.stretch + WISP.sinks) * smooth(since / WISP.breaks);
  return { stretch: falls * Math.exp(-Math.max(0, since - WISP.breaks) * 2.6), wisp: since < WISP.lasts ? Math.max(0.01, since / WISP.lasts) : 0 };
}

/**
 * A flame's own life at a moment. It mostly drifts, because shaking would make it look like an electric candle, and now
 * and then something happens to it. `calm` is how still it has become around it, 0 to 1.
 */
export function living(nature: Nature, time: number, calm: number): Living {
  const { seed, restless } = nature;
  const clock = clockOf(nature, time);
  const wave = (rate: number, row: number): number => noise(clock * rate, seed * 3.1 + row) * 2 - 1;
  const alive = restless * (1 - (1 - GATHERED) * calm);
  const nth = Math.floor(clock / WISP_EVERY_S);
  const letsGo = chance(seed + nth * 0.731, 4) < nature.wisps;
  const begins = (nth + 0.1 + 0.6 * chance(seed + nth * 0.413, 5)) * WISP_EVERY_S;
  const event = letsGo ? lettingGo(clock - begins) : { stretch: 0, wisp: 0 };
  const allows = smooth((1 - calm) / 0.4);
  return {
    sway: alive * (0.1 * wave(0.5, 0) + 0.04 * wave(1.7, 5)),
    stretch: alive * (0.09 * wave(0.37, 11) + 0.035 * wave(2.3, 17)) + event.stretch * allows,
    tremble: alive * (0.06 * wave(6.5, 23) + 0.035 * wave(13, 29)),
    wisp: allows > 0.1 ? event.wisp : 0,
  };
}

/** Whether the ghee spits between two moments. */
export function spitsBetween(nature: Nature, from: number, to: number): boolean {
  const [before, now] = [clockOf(nature, from), clockOf(nature, to)];
  const nth = Math.floor(now / SPIT_EVERY_S);
  if (chance(nature.seed + nth * 0.917, 6) >= SPITS) return false;
  const at = (nth + 0.05 + 0.9 * chance(nature.seed + nth * 0.577, 7)) * SPIT_EVERY_S;
  return at > before && at <= now;
}

/** A flame as the ones beside it see it. Lengths are in window heights. `sway` is only what it does by itself, or two of them would hand the wind back and forth. */
export interface Near {
  x: number;
  y: number;
  size: number;
  sway: number;
}

/** What a flame feels of those beside it. */
export interface Company {
  /** Which way they draw it, and how far it leans by that. Each takes its air from between them. */
  drawn: number;
  /** How they sway, and how much it goes along with that, 0 to 1. */
  sway: number;
  together: number;
}

export const ALONE: Company = { drawn: 0, sway: 0, together: 0 };
/** In flames, how near another has to be to be felt. */
const FELT = 2.6;

export function company(me: Near, others: Iterable<Near>): Company {
  let [drawn, swaying, felt, nearest] = [0, 0, 0, 0];
  for (const other of others) {
    const [dx, dy] = [other.x - me.x, other.y - me.y];
    const away = Math.hypot(dx, dy);
    const close = Math.max(0, 1 - away / (FELT * Math.max(me.size, other.size))) ** 2;
    if (!close) continue;
    drawn += away ? (dx / away) * close * 0.9 : 0;
    swaying += close * other.sway;
    felt += close;
    nearest = Math.max(nearest, close);
  }
  return felt ? { drawn: Math.min(0.55, Math.max(-0.55, drawn)), sway: swaying / felt, together: Math.min(0.85, nearest * 1.6) } : ALONE;
}
