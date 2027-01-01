import { moonPhase } from "./moon.ts";
import type { Sat } from "./sats.ts";

const MINUTE_MS = 60_000;
const DAY_MINUTES = 24 * 60;
const DAY_MS = DAY_MINUTES * MINUTE_MS;
const YEAR_DAYS = 365.2422;
/** In a year the stars come round once more than the sun does, so each day they are a little early. */
const SOONER = 1 + 1 / YEAR_DAYS;
/** A new sky is laid out for this many days, so that its first ones don't fill it. */
const FEWEST_DAYS = 45;
/** Keeps the middle, where the circles are small, from being too dense. */
const SPREAD = 0.82;
/** How far from the middle the first day lies. The star is within. */
export const HUB = 0.225;

const share = (turns: number): number => turns - Math.floor(turns);
/** Days since 1970 by the clock on the wall where somebody sat. */
const wallDays = ({ at, ahead }: Pick<Sat, "at" | "ahead">): number => (at + ahead * MINUTE_MS) / DAY_MS;

export const dayOf = (sat: Pick<Sat, "at" | "ahead">): number => Math.floor(wallDays(sat));
export const hourOf = (sat: Pick<Sat, "at" | "ahead">): number => share(wallDays(sat)) * 24;

const PARTS: [until: number, name: string][] = [[4, "In the night"], [8, "Early in the morning"], [12, "In the morning"], [17, "In the afternoon"], [21, "In the evening"], [24, "Late in the evening"]];
export const partOfDay = (hour: number): string => PARTS.find(([until]) => hour < until)![1];

/** How far round the sky was when a sitting began, as a share of a whole turn. */
export const turnedAt = (sat: Pick<Sat, "at" | "ahead">): number => share(wallDays(sat) * SOONER);
/** How far it turned in so many minutes. */
export const turnedFor = (minutes: number): number => (minutes / DAY_MINUTES) * SOONER;

/** A year of somebody's sittings. It begins with their first one, or on the day that one came round again. */
export interface SkyYear {
  /** The day it begins on, in days since 1970. */
  from: number;
  /** How many of its days have come. */
  days: number;
  sats: Sat[];
}

const beginOf = (first: number, year: number): number => first + Math.ceil(year * YEAR_DAYS);

export function yearsOf(sats: Sat[], now: number, ahead: number): SkyYear[] {
  if (!sats.length) return [];
  const days = sats.map(dayOf);
  const first = Math.min(...days);
  const last = Math.max(dayOf({ at: now, ahead }), ...days);
  const years: SkyYear[] = [];
  for (let from = first; from <= last; from = beginOf(first, years.length)) {
    const next = beginOf(first, years.length + 1);
    years.push({ from, days: Math.min(next, last + 1) - from, sats: sats.filter((_, i) => days[i]! >= from && days[i]! < next) });
  }
  return years;
}

/** How far out a day of a year lies: 0 is the middle, and 1 the edge. The year moves closer together as it grows. */
export const reachOf = (day: number, days: number): number => HUB + (1 - HUB) * ((day + 0.5) / Math.max(FEWEST_DAYS, days)) ** SPREAD;

/** The days of a year whose night had a full moon. */
export function fullMoonsOf(from: number, days: number): number[] {
  const phase = (day: number): number => moonPhase(new Date((from + day) * DAY_MS));
  return Array.from({ length: days }, (_, day) => day).filter((day) => phase(day) < 0.5 && phase(day + 1) >= 0.5);
}

/** The sitting whose arc is nearest to a place in the sky, if one is within reach. A place is as far out as `reachOf` says, and a share of a turn round. */
export function nearestArc({ from, days, sats }: SkyYear, out: number, turn: number, within: number): Sat | undefined {
  let [nearest, best]: [number, Sat | undefined] = [within, undefined];
  for (const sat of sats) {
    const off = reachOf(dayOf(sat) - from, days) - out;
    if (Math.abs(off) > nearest) continue;
    const past = share(turn - turnedAt(sat));
    const long = turnedFor(sat.minutes);
    const beside = past < long ? 0 : Math.min(past - long, 1 - past) * 2 * Math.PI * out;
    const far = Math.hypot(off, beside);
    if (far < nearest) [nearest, best] = [far, sat];
  }
  return best;
}
