import type { Sat } from "./sats.ts";
import { hourOf } from "./sky.ts";
import { BEGINS_AT_HOUR } from "./tending.ts";
import { BEADS } from "./mala.ts";

/**
 * What is offered at an altar comes back blessed, and is called prasad. Here sittings are offered.
 * What comes back is small, lies there one morning, and is told of nowhere: "Let the fragrance of the Kriya flower be wafted naturally, without any display." Chapter 35
 */
export const PRASAD = {
  mustard: { name: "A mustard plant", says: "“Which indeed is the least of all seeds: but when it is grown, it is the greatest among herbs.” Matthew 13:32" },
  grain: { name: "A grain of gold", says: "“Yonder light is the glow of a golden palace, materialized here tonight by the peerless Babaji.” Chapter 34" },
  sprig: { name: "A sprig of olive", says: "“What, could ye not watch with me one hour?” Matthew 26:40" },
  oil: { name: "A small bottle of oil", says: "“Why, seven drops of lamp oil must surely foil the power of Yama!” Chapter 32" },
  kites: { name: "A paper kite", says: "“I suppose She would give you those two kites!” Chapter 1" },
  berry: { name: "A strawberry", says: "“Then you will remember this day in Simla.” Chapter 21" },
  ring: { name: "A ring", says: "“But when he was yet a great way off, his father saw him, and had compassion, and ran . . .” Luke 15:20" },
} as const;
export type PrasadName = keyof typeof PRASAD;
export const PRASAD_NAMES = Object.keys(PRASAD) as PrasadName[];

export interface Prasad {
  /** What lies on the altar, and when the sitting began that brought it. There can be two kites, and some strawberries. */
  lies: Partial<Record<PrasadName, number[]>>;
  /** How far the mustard has grown, 0 to 1. */
  grown: number;
  /** How many beads of the mala have been warmed, and how many petals of the lotus are open. */
  beads: number;
  petals: number;
}

/** In minutes. */
const [FOR_THE_GRAIN, FOR_THE_SPRIG] = [33, 60];
const [DAWNS, KITES, MOST_BERRIES] = [7, 2, 5];
/** Whoever has been away for so many days has come back from far. */
export const AWAY_DAYS = 40;
export const PETALS = 1000;
/** In hours: when dawn is, until when it is morning, and from when it is evening. */
const [DAWN, NOON, EVENING] = [[4, 8], 12, 17] as const;
/** The mustard is this far from its full height, 1/e of it, after so many hours. */
const GROWS_HOURS = 60;

const DAY_MS = 86_400_000;
const first = <T>(all: Iterable<T>, many: number): T[] => [...all].slice(0, many);

/** What lies on the altar on this morning. What was sat today isn't there until tomorrow. */
export function prasadOf(sats: Sat[], now: number, ahead: number): Prasad {
  const dayOf = (one: { at: number; ahead: number }): number => Math.floor((one.at + one.ahead * 60_000) / DAY_MS - BEGINS_AT_HOUR / 24);
  const today = dayOf({ at: now, ahead });
  const sat = sats.filter((one) => dayOf(one) < today).sort((a, b) => a.at - b.at);
  const [begin] = sat;
  if (!begin) return { lies: {}, grown: 0, beads: 0, petals: 0 };

  const ofDay = new Map<number, Sat[]>();
  for (const one of sat) ofDay.set(dayOf(one), [...(ofDay.get(dayOf(one)) ?? []), one]);
  const isAtDawn = (one: Sat): boolean => hourOf(one) >= DAWN[0] && hourOf(one) < DAWN[1];
  const isInMorning = (one: Sat): boolean => hourOf(one) >= BEGINS_AT_HOUR && hourOf(one) < NOON;
  const isInEvening = (one: Sat): boolean => hourOf(one) >= EVENING || hourOf(one) < BEGINS_AT_HOUR;

  const grain = sat.find(({ minutes }) => minutes >= FOR_THE_GRAIN);
  const sprig = sat.find(({ minutes, by }) => by === "jesus" && minutes >= FOR_THE_SPRIG);
  const oil = [...ofDay.values()].flatMap((all) => all.find(isAtDawn) ?? [])[DAWNS - 1];
  const kites = first([...ofDay.values()].flatMap((all) => (all.some(isInMorning) ? (all.find(isInEvening) ?? []) : [])), KITES);
  const berries = Math.min(MOST_BERRIES, yearsBetween(dayOf(begin), today));
  const ring = sat.find((one, i) => i > 0 && dayOf(one) - dayOf(sat[i - 1]!) >= AWAY_DAYS);

  const hours = sat.reduce((all, { minutes }) => all + minutes, 0) / 60;
  return {
    lies: {
      mustard: [begin.at],
      ...(grain && { grain: [grain.at] }),
      ...(sprig && { sprig: [sprig.at] }),
      ...(oil && { oil: [oil.at] }),
      ...(kites.length && { kites: kites.map(({ at }) => at) }),
      ...(berries && { berry: Array.from({ length: berries }, () => begin.at) }),
      ...(ring && { ring: [ring.at] }),
    },
    grown: 1 - Math.exp(-hours / GROWS_HOURS),
    beads: Math.min(BEADS, sat.length),
    petals: Math.min(PETALS, Math.floor(hours)),
  };
}

/** How often a day of the calendar has come round again since. Days are counted from 1970. */
function yearsBetween(since: number, until: number): number {
  const [from, to] = [new Date(since * DAY_MS), new Date(until * DAY_MS)];
  const isStillToCome = to.getUTCMonth() < from.getUTCMonth() || (to.getUTCMonth() === from.getUTCMonth() && to.getUTCDate() < from.getUTCDate());
  return to.getUTCFullYear() - from.getUTCFullYear() - (isStillToCome ? 1 : 0);
}
