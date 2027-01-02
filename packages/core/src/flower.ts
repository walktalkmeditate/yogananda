import { altarDay, BEGINS_AT_HOUR } from "./tending.ts";

const DAY_MS = 86_400_000;

/** One of these waits on the altar each day. */
export const DAY_FLOWERS = ["rose", "lotus", "marigold", "frangipani", "hibiscus"] as const;
export type DayFlowerName = (typeof DAY_FLOWERS)[number];

/** Which one a day has, and the number that settles how its petals lie. */
export function flowerOf(day: string): { name: DayFlowerName; seed: number } {
  const seed = Date.parse(day) / DAY_MS;
  return { name: DAY_FLOWERS[seed % DAY_FLOWERS.length]!, seed };
}

/** The one flower a visitor brings in a day, and who it lies before. Kept only on their own device. */
export interface Gift {
  day: string;
  before: string;
}

/** The altar is clear again in the morning. */
export const giftNow = (gift: Gift | undefined, now: Date): Gift | undefined => (gift?.day === altarDay(now) ? gift : undefined);

/** The day whose flower lies pressed in the book: the last one that was given on a day before this one. */
export const pressedNow = (gift: Gift | undefined, pressed: string | undefined, now: Date): string | undefined => (gift && gift.day < altarDay(now) && gift.day > (pressed ?? "") ? gift.day : pressed);

/** The hour of the clock in the altar's day, which goes on past midnight: at two in the night it is 26. */
export function hourOfDay(now: Date): number {
  const hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600 + now.getMilliseconds() / 3_600_000;
  return hour < BEGINS_AT_HOUR ? hour + 24 : hour;
}

/** What a day has done for its flower, in hours of that day. */
export interface FlowerDay {
  /** When the lamps were lit. */
  lit?: number | undefined;
  /** From when to when somebody sat, one time after another. One that still burns ends later than now. */
  sat: [from: number, to: number][];
}

/** How far the light of the lamps opens it. */
const LOOSENED = 0.2;

/** How far it has opened, 0 to 1: in bud in the morning, loosened once the lamps are lit, and in full bloom by the last bell. */
export function opened({ lit, sat }: FlowerDay, hour: number): number {
  if (sat.some(([, to]) => to <= hour)) return 1;
  const loosened = lit !== undefined && lit <= hour ? LOOSENED : 0;
  const sits = sat.find(([from]) => from <= hour);
  return sits ? loosened + ((1 - loosened) * (hour - sits[0])) / (sits[1] - sits[0]) : loosened;
}

const [STARTS_TO_FALL, BARE_BY] = [19.5, 24 + BEGINS_AT_HOUR];

/** How much of it has fallen, 0 to 1. Nothing falls from a bud, or while somebody sits, and it is bare by the end of its day. */
export function fallen({ lit, sat }: FlowerDay, hour: number): number {
  const woke = Math.min(lit ?? Infinity, ...sat.map(([from]) => from));
  let [from, gone] = [Math.max(STARTS_TO_FALL, woke), 0];
  const until = (to: number): void => {
    if (to <= from) return;
    gone += ((1 - gone) * (Math.min(to, BARE_BY) - from)) / (BARE_BY - from);
    from = to;
  };
  for (const [begins, ends] of sat) {
    if (begins >= hour) break;
    until(begins);
    from = Math.max(from, ends);
  }
  until(hour);
  return gone;
}

/** The night after this day. */
const WHITE = { day: "07-25", opens: 20, open: 24, closes: 26.5 };

/** In one night of the year, how far a white flower has opened in Babaji's mountains, 0 to 1. */
export function whiteFlower(now: Date): number {
  if (!altarDay(now).endsWith(WHITE.day)) return 0;
  const hour = hourOfDay(now);
  return Math.max(0, Math.min(1, (hour - WHITE.opens) / (WHITE.open - WHITE.opens), (BARE_BY - hour) / (BARE_BY - WHITE.closes)));
}
