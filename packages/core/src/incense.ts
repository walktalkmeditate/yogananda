/** A stick of incense that times a sitting, as real ones have in temples. Kept only on the visitor's own device. */
export interface Stick {
  /** When it was lit, in milliseconds. */
  at: number;
  /** How long it burns, by the length it was broken to. */
  minutes: number;
  /** The master at whose own altar it was lit, if it wasn't on the one of all five. */
  by?: string;
  /** Whether the sitting it was the time of has been kept. */
  isKept?: true;
}

/** In minutes: the shortest stick, a whole one, where they break, the one that stands there first, and the most that the cup holds: three whole ones. */
export const STICK = { least: 5, whole: 60, every: 5, first: 20, most: 180 };
const MINUTE_MS = 60_000;

/** How much of it is left to burn, in minutes. */
export function leftOf({ at, minutes }: Stick, now: number): number {
  return Math.min(minutes, Math.max(0, minutes - (now - at) / MINUTE_MS));
}

/** The minutes it burns if it is broken at this height, in whole ones. Broken at the foot, nothing is left, and past a whole one others stand beside it. */
export function breakAt(height: number): number {
  const minutes = Math.round((height * STICK.whole) / STICK.every) * STICK.every;
  return Math.min(STICK.most, Math.max(0, minutes));
}

/** The sticks in the cup, by how much of a whole one is left of each, and which of them burns. They burn one after another. */
export interface Standing {
  heights: number[];
  burning: number;
}

export function standingOf(minutes: number, left: number): Standing {
  let gone = minutes - left;
  const long = Array.from({ length: Math.ceil(minutes / STICK.whole) }, (_, i) => Math.min(STICK.whole, minutes - i * STICK.whole));
  const heights = long.map((one) => {
    const burned = Math.min(one, gone);
    gone -= burned;
    return (one - burned) / STICK.whole;
  });
  const burning = heights.findIndex((height) => height > 0);
  return { heights, burning: burning < 0 ? heights.length - 1 : burning };
}

/** How many whole minutes somebody sat with a stick. A clock that is off by a hair takes no minute away. */
export const satFor = (stick: Stick, now: number): number => Math.floor(stick.minutes - leftOf(stick, now) + 0.001);

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty"];
const HOURS = ["an hour", "two hours", "three hours"];

/** A whole number of minutes, from one on. */
export function inExactWords(minutes: number): string {
  const [hours, over] = [Math.floor(minutes / 60), minutes % 60];
  const number = ONES[over] ?? [TENS[Math.floor(over / 10)], ONES[over % 10]].filter(Boolean).join("-");
  const rest = `${number} minute${over === 1 ? "" : "s"}`;
  if (!hours) return rest;
  const whole = HOURS[hours - 1] ?? `${hours} hours`;
  return over ? `${whole} and ${over === 30 ? "a half" : rest}` : whole;
}

/** To the next five minutes, as a stick is broken. */
export const inWords = (minutes: number): string => (minutes < STICK.every / 2 ? "a few minutes" : inExactWords(Math.round(minutes / STICK.every) * STICK.every));

/** The bells there are to choose from. */
export const RINGS = ["temple", "yoga", "clear", "burma", "echo"] as const;
export type Ring = (typeof RINGS)[number];

/** How somebody likes to sit: how long, which bells ring at the beginning and the end, and how many on the way. */
export interface Setting {
  minutes: number;
  first?: Ring;
  between: number;
  through: Ring;
  last?: Ring;
}
export const USUAL: Setting = { minutes: STICK.first, first: "temple", between: 0, through: "burma", last: "yoga" };
export const MOST_BETWEEN = 3;

/** A bell that hangs on the sticks, and after how many minutes the ember comes to it. */
export interface Hung {
  at: number;
  ring: Ring;
}

export function bellsOf({ minutes, first, between, through, last }: Setting): Hung[] {
  return [
    ...(first ? [{ at: 0, ring: first }] : []),
    ...Array.from({ length: between }, (_, i): Hung => ({ at: (minutes * (i + 1)) / (between + 1), ring: through })),
    ...(last ? [{ at: minutes, ring: last }] : []),
  ];
}

/** How a stick that burns is still set. One that was broken shorter has lost its bells on the way. */
export const setOn = (setting: Setting, { minutes }: Pick<Stick, "minutes">): Setting => ({ ...setting, minutes, between: minutes === setting.minutes ? setting.between : 0 });

const ringIn = (one: unknown): Ring | undefined => RINGS.find((ring) => ring === one);
const within = (one: unknown, least: number, most: number, otherwise: number): number => (Number.isInteger(one) ? Math.min(most, Math.max(least, one as number)) : otherwise);

/** What a browser or a file has kept, put right where it isn't anything that could have been set. */
export function settingIn(one: unknown): Setting | undefined {
  if (typeof one !== "object" || one === null || Array.isArray(one)) return undefined;
  const { minutes, first, between, through, last } = one as Record<string, unknown>;
  const [begins, ends] = [ringIn(first), ringIn(last)];
  return {
    minutes: within(minutes, STICK.least, STICK.most, USUAL.minutes),
    ...(begins && { first: begins }),
    between: within(between, 0, MOST_BETWEEN, USUAL.between),
    through: ringIn(through) ?? USUAL.through,
    ...(ends && { last: ends }),
  };
}

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** When it is out the light on the altar rises, so that closed eyes can tell without a bell. 0 to 1, by seconds since. */
export function lightAfter(seconds: number): number {
  return smooth(0, 9, seconds) * (1 - smooth(16, 32, seconds));
}

/** In seconds after a stick went out: when its ember leaves it, and when it comes to the star over the altar. */
const [LEAVES, COMES] = [1.2, 7.6];

/** The ember that rises from a stick that went out: how far along it is, while it is on its way, and how bright the star is that it came to. */
export function emberAfter(seconds: number): { along: number | undefined; star: number } {
  const along = (seconds - LEAVES) / (COMES - LEAVES);
  return { along: along > 0 && along < 1 ? along : undefined, star: smooth(COMES - 0.4, COMES + 1.4, seconds) * (1 - smooth(40, 60, seconds)) };
}
