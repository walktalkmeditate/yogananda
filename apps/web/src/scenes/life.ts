import type { Kind } from "./creatures.ts";
import { type Area, openPlaces } from "./standing.ts";
import { CLIFF_EDGE, valley } from "./valley.ts";
import { LIP, type Spot, type View } from "./view.ts";

/** An animal or a person, drawn small. */
export interface Creature {
  kind: Kind;
  x: number;
  y: number;
  /** From nose to tail, in the scene's units. */
  long: number;
  /** Nose up is negative, in radians. */
  turn: number;
  facing: 1 | -1;
  /** The water's surface. What is lower isn't seen. */
  surface?: number;
}

/** A small light, of fire or of silver. A puff is silver that hides what is behind it. */
export interface Glimmer {
  x: number;
  y: number;
  size: number;
  bright: number;
  of: "fire" | "silver" | "puff";
}

export interface Living {
  creatures?: Creature[];
  lights?: Glimmer[];
  /** Water broken by something. Each has its own number, so it is only counted once. */
  splash?: { number: number; at: Spot; hard: number };
}

/** What life in a scene goes by. */
export interface Moment {
  view: View;
  /** Seconds since it started to come, and how far it is here, 0 to 1. */
  since: number;
  here: number;
  /** The scene's own clock, in seconds. */
  time: number;
  day: number;
  stars: number;
  /** 1 to 12. */
  month: number;
}

export type Life = (now: Moment) => Living;

const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};
const step = (from: number, to: number, value: number) => smooth((value - from) / (to - from));
/** A number from 0 to 1 that is always the same for the same number. */
const chance = (n: number) => {
  const v = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return v - Math.floor(v);
};

/** One leap out of the water, `t` from 0 to 1. Something that only rolls at the surface tips by `roll` instead. */
function leap(kind: Kind, t: number, [x, y]: Spot, long: number, reach: number, high: number, facing: 1 | -1, roll?: number): Creature {
  return {
    kind,
    x: x + facing * reach * (t - 0.5),
    y: y - high * 4 * t * (1 - t),
    long,
    turn: roll ? -roll * Math.cos(Math.PI * t) : Math.atan2(-high * 4 * (1 - 2 * t), reach),
    facing,
    surface: y,
  };
}

/** Something that surfaces again and again, each time in another place. */
function surfacing(now: Moment, area: Area, { kind, every, lasts, long, reach, high, roll, hard }: { kind: Kind; every: number; lasts: number; long(y: number): number; reach: number; high: number; roll?: number; hard: number }): Living {
  const nth = Math.floor(now.since / every);
  const t = ((now.since % every) - 1.2) / lasts;
  const places = openPlaces(now.view, area);
  const at = places[(nth * 3) % places.length]!;
  const facing = chance(nth) < 0.5 ? 1 : -1;
  const size = long(at[1]);
  const water = (end: 0 | 1): Living["splash"] => ({ number: nth * 2 + end, at: [at[0] + facing * reach * size * (end - 0.5), at[1]], hard });
  if (t < 0 || t > 1.4) return {};
  if (t > 1) return { splash: water(1) };
  return { creatures: [leap(kind, t, at, size, reach * size, high * size, facing, roll)], ...(t < 0.4 && { splash: water(0) }) };
}

/** A fish of the lake of Galilee. */
export const fishLeaps = (area: Area): Life => (now) =>
  surfacing(now, area, { kind: "fish", every: 7, lasts: 0.85, long: (y) => (now.view.portrait ? 0.042 : 0.03) + 0.13 * y, reach: 1.7, high: 1.15, hard: 0.42 });

/** The blind dolphin of the Ganges, which comes up at Benares to breathe and shows little more than its back. */
export const riverDolphin = (area: Area): Life => (now) =>
  surfacing(now, area, { kind: "river-dolphin", every: 8.5, lasts: 1.8, long: (y) => (now.view.portrait ? 0.07 : 0.045) + 0.17 * y, reach: 0.9, high: 0.07, roll: 0.42, hard: 0.36 });

/** The path up the shoulder of the mountain, turning back on itself: across from 0 to 1, and up from 0 to 1. */
const PATH: Spot[] = [[0, 0], [0.5, 0.2], [0.29, 0.41], [0.76, 0.6], [0.56, 0.78], [1, 1]];
const PATH_CLIMBS = 0.17;
const BAND = 9;
const CLIMBS_S = 78;

/**
 * "The peerless master moves with his group from place to place in the mountains," and "sometimes he goes on foot
 * from peak to peak." By night their lanterns are seen, and by day the travelers themselves, very small.
 */
export const wanderers: Life = ({ view, since, here, time, day }) => {
  const [from, foot] = valley(view, 0.035);
  const creatures: Creature[] = [];
  const lights: Glimmer[] = [];
  for (let i = 0; i < BAND; i += 1) {
    const climbed = ((since - i * 2.9 - 1.6 * chance(i)) / CLIMBS_S) % 1.25;
    if (climbed <= 0 || climbed >= 1) continue;
    const along = climbed * (PATH.length - 1);
    const leg = Math.floor(along);
    const [a, b] = [PATH[leg]!, PATH[leg + 1]!];
    const x = from + (CLIFF_EDGE - 0.02 - from) * (a[0] + (b[0] - a[0]) * (along - leg));
    const y = foot - PATH_CLIMBS * (a[1] + (b[1] - a[1]) * (along - leg));
    const seen = here * smooth(climbed * 14) * smooth((1 - climbed) * 14);
    const night = 1 - step(0.25, 0.6, day);
    if (day > 0.2) creatures.push({ kind: "walker", x, y: y - 0.004, long: 0.021, turn: 0.04 * Math.sin(time * 5 + i * 2), facing: b[0] > a[0] ? 1 : -1 });
    lights.push({ x: x + 0.0012 * Math.sin(time * 3.1 + i * 2), y: y - 0.004, size: 0.0045 + 0.0025 * chance(i + 4), bright: seen * night * (0.55 + 0.3 * chance(i + 7) + 0.15 * Math.sin(time * 4.3 + i * 5)), of: "fire" });
  }
  return { creatures, lights };
};

/** Where the sea ends on the beach at Puri. The shader draws it there. */
const edgeAt = (x: number) => 0.024 + 0.158 * step(1.15, 2.05, x) + 0.05 * step(2.0, 2.6, x);
const TIDE = 0.8168;

/** The months olive ridley turtles come ashore on the coast of Orissa to lay their eggs. */
export const TURTLE_MONTHS = [11, 12, 1, 2, 3, 4, 5];

/** The lanterns of fishermen out for the night, far off on the Bay of Bengal. */
const nightFishers: Life = ({ time, here }) => ({
  lights: Array.from({ length: 4 }, (_, i) => ({
    x: 1.62 + 0.19 * i + 0.05 * chance(i) + 0.012 * Math.sin(time * 0.04 + i * 2),
    y: 0.0035 + 0.0012 * Math.sin(time * 0.9 + i * 1.7),
    size: 0.008,
    bright: here * (0.62 + 0.2 * Math.sin(time * 2.3 + i * 4)),
    of: "fire",
  })),
});

/**
 * At night an olive ridley comes up the sand, rests, and goes back, or in the other months fishermen's lanterns show
 * out at sea. By day sanderlings run from each wave.
 */
export const beachLife: Life = (now) => {
  const { view, since, time, day, month } = now;
  if (day < 0.5 && !TURTLE_MONTHS.includes(month)) return nightFishers(now);
  const lowest = view.ledge - LIP - 0.018;
  let from = view.portrait ? 2.28 : 1.99;
  /* The sand runs up to the left, so where the ledge hides it, look farther along the beach. */
  while (from > 1.6 && edgeAt(from) + 0.04 > lowest) from -= 0.01;
  const to = from - (view.portrait ? 0.11 : 0.19);
  const wet = edgeAt(from) + 0.012;
  if (day < 0.5) {
    const [up, rest, down] = [34, 16, 30];
    const t = since % (up + rest + down + 10);
    const crept = t < up ? t / up : t < up + rest ? 1 : 1 - (t - up - rest) / down;
    if (crept <= 0) return {};
    const heave = Math.floor(crept * 16) + smooth(((crept * 16) % 1) * 1.7);
    const p = heave / 16;
    const homeward = t > up + rest;
    const x = from + (to - from) * p;
    const y = Math.min(lowest, wet + (view.portrait ? 0.1 : 0.036) * p);
    return { creatures: [{ kind: (crept * 16) % 1 < 0.55 && crept < 1 ? "turtle-pulling" : "turtle", x, y, long: view.portrait ? 0.07 : 0.042, turn: 0.05, facing: homeward ? 1 : -1 }] };
  }
  const wave = Math.sin(time * TIDE);
  const running = Math.cos(time * TIDE);
  return {
    creatures: Array.from({ length: 5 }, (_, i): Creature => {
      const x = (from + to) / 2 + (i - 2) * 0.028 + 0.013 * wave + 0.006 * chance(i);
      const quick = Math.abs(running) > 0.35 && Math.sin(time * 34 + i * 2) > 0;
      const y = edgeAt(x) + 0.014 + 0.009 * (1 + wave) + 0.006 * chance(i + 9);
      return { kind: quick ? "sanderling-running" : "sanderling", x, y: Math.min(lowest, y), long: view.portrait ? 0.045 : 0.03, turn: 0, facing: running > 0 ? 1 : -1 };
    }),
  };
};

/** The months gray whales pass Encinitas, going south to have their calves and coming north with them. */
export const WHALE_MONTHS = [12, 1, 2, 3, 4];
const BREATHS = [2, 10.5, 19];
const DIVES_AT = 24.5;
const WHALE_ROUND_S = 46;

export const pacificLife = (area: Area): Life => (now) => {
  const { since, day, month, view } = now;
  if (!WHALE_MONTHS.includes(month)) {
    return surfacing(now, area, { kind: "sea-dolphin", every: 7.5, lasts: 1.15, long: (y) => (view.portrait ? 0.06 : 0.044) + 0.17 * y, reach: 2, high: 0.75, hard: 0.4 });
  }
  const t = since % WHALE_ROUND_S;
  const [x, y] = [2.16 - 0.0021 * t, 0.021];
  const creatures: Creature[] = [];
  const lights: Glimmer[] = [];
  for (const breath of BREATHS) {
    const a = t - breath;
    if (a > -0.8 && a < 3.4) creatures.push({ kind: "whale", x, y: y + 0.007 - 0.011 * smooth((a + 0.8) / 1.2) * (1 - smooth((a - 1.8) / 1.6)), long: 0.062, turn: 0, facing: -1, surface: y });
    if (a < 0 || a > 3) continue;
    for (let i = 0; i < 14; i += 1) {
      const [side, up] = [chance(i) - 0.5, 0.35 + 0.65 * chance(i + 20)];
      const risen = 1 - (1 - Math.min(1, a / 0.7)) ** 2;
      lights.push({ x: x - 0.02 + side * 0.012 * (0.4 + a) + 0.004 * a, y: y - 0.004 - 0.037 * risen * up + 0.005 * a * a * 0.3, size: 0.006 + 0.0075 * a, bright: 0.42 * (1 - a / 3) * (0.35 + 0.65 * day), of: "puff" });
    }
  }
  const dive = (t - DIVES_AT) / 3.6;
  if (dive > 0 && dive < 1) creatures.push({ kind: "fluke", x, y: y + 0.012 - 0.026 * Math.sin(Math.PI * dive), long: 0.052, turn: 0, facing: -1, surface: y });
  return { creatures, lights };
};

const FIREFLIES = 18;
const MOTES = 26;

/** A place on the stone or in the sky around the pictures, always the same for the same number. */
function aroundPictures(view: View, nth: number): Spot {
  const across = view.picture.right - view.picture.left;
  const covered = ([x, y]: Spot) =>
    view.pictures.some((one) => x > one.left - 0.12 * across && x < one.right + 0.12 * across && y > one.top - 0.12 * across && y < one.bottom + 0.05 * across);
  const top = Math.max(view.top, view.picture.top - 1.1 * across);
  let at: Spot = [0, 0];
  for (let i = 0; i < 12; i += 1) {
    at = [
      view.left + (view.right - view.left) * (0.06 + 0.86 * chance(nth * 13 + i)),
      top + (view.ledge - top) * (0.06 + 0.84 * chance(nth * 17 + i + 0.5)),
    ];
    if (!covered(at)) return at;
  }
  return at;
}

/** After dark fireflies drift in among the five pictures. By day, dust turns gold in the light of the lamps. */
export const aroundTheLamps: Life = ({ view, here, time, day }) => {
  const lights: Glimmer[] = [];
  const near = smooth(here);
  const night = 1 - step(0.3, 0.6, day);
  const high = view.high / view.unit;
  for (let i = 0; i < FIREFLIES && night > 0; i += 1) {
    const [homeX, homeY] = aroundPictures(view, i);
    const x = homeX + high * (0.022 * Math.sin(time * (0.31 + 0.2 * chance(i)) + i * 2.1) + 0.012 * Math.sin(time * 0.83 + i));
    const y = homeY + high * 0.022 * Math.sin(time * (0.27 + 0.2 * chance(i + 5)) + i * 1.3);
    const [farX, farY] = [i % 2 ? view.left - 0.05 : view.right + 0.05, homeY - 0.1 * high];
    const flash = Math.max(0, Math.sin(time * (0.9 + 0.5 * chance(i + 3)) + i * 2.7)) ** 3;
    lights.push({ x: farX + (x - farX) * near, y: farY + (y - farY) * near, size: 0.0075, bright: night * (0.12 + 0.88 * flash) * Math.min(1, here * 3), of: "fire" });
  }
  for (let i = 0; i < MOTES && night < 1; i += 1) {
    const rise = (chance(i + 60) + time * (0.011 + 0.01 * chance(i))) % 1;
    const [homeX, homeY] = aroundPictures(view, i + 100);
    lights.push({ x: homeX + high * 0.02 * Math.sin(time * 0.4 + i), y: homeY + high * (0.05 - 0.1 * rise), size: 0.0055, bright: 0.5 * (1 - night) * near * Math.sin(Math.PI * rise), of: "fire" });
  }
  return { lights };
};

const METEOR_EVERY_S = 24;

/** A shooting star, now and then, in the open sky by the moon. */
export function meteor({ since, stars, view }: Moment, [x, y]: Spot): Glimmer[] {
  const t = ((since % METEOR_EVERY_S) - 5) / 0.9;
  if (stars < 0.5 || t < 0 || t > 1.25) return [];
  const way = x > (view.left + view.right) / 2 ? -1 : 1;
  const high = view.high / view.unit;
  return Array.from({ length: 16 }, (_, i) => {
    const at = Math.min(1, t) - i * 0.022;
    return {
      x: x + way * high * (0.08 + 0.3 * at),
      y: y + high * (-0.01 + 0.075 * at),
      size: 0.005 * (1 - i / 20),
      bright: at < 0 ? 0 : stars * Math.sin(Math.PI * Math.min(1, t / 1.25)) * (1 - i / 16) ** 1.6,
      of: "silver" as const,
    };
  });
}
