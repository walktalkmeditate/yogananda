import { STICK } from "./incense.ts";

/** A sitting that somebody sat. Kept only on their own device. */
export interface Sat {
  /** When it began, in milliseconds. No two begin at once, so it is also what tells them apart. */
  at: number;
  minutes: number;
  /** In minutes: how far the clock where they sat was ahead of UTC. */
  ahead: number;
  /** The master at whose own altar they sat, if it wasn't at the one of all five. */
  by?: string;
  /** What they wrote about it. */
  words?: string;
}

/** A sitting on a date before or after these was never sat, and a sky with it in would have no end. */
const DATES = { first: Date.UTC(1970), last: Date.UTC(2100) };
/** No place on Earth has a clock further ahead or behind than this. */
const MOST_AHEAD = 15 * 60;

export const isSat = (one: unknown): one is Sat => {
  if (typeof one !== "object" || one === null) return false;
  const { at, minutes, ahead, by, words } = one as Record<string, unknown>;
  return (
    typeof at === "number" &&
    at >= DATES.first &&
    at < DATES.last &&
    Number.isInteger(minutes) &&
    (minutes as number) > 0 &&
    (minutes as number) <= STICK.most &&
    typeof ahead === "number" &&
    Math.abs(ahead) <= MOST_AHEAD &&
    [by, words].every((said) => said === undefined || typeof said === "string")
  );
};

/** Both together, in the order they were sat. If both tell of the same one, the longer is true, because the other was kept too early, and what was written about either stays. */
export function allSats(here: Sat[], there: Sat[]): Sat[] {
  const all = new Map<number, Sat>();
  for (const sat of [...here, ...there]) {
    const known = all.get(sat.at);
    const longer = known && known.minutes >= sat.minutes ? known : sat;
    const words = known?.words ?? sat.words;
    if (longer.minutes > 0) all.set(sat.at, words ? { ...longer, words } : longer);
  }
  return [...all.values()].sort((a, b) => a.at - b.at);
}

export const withSat = (sats: Sat[], sat: Sat): Sat[] => allSats(sats, [sat]);

/** The cup is filled this far, 1 - 1/e of it, by so many hours of incense. */
const FILLS_HOURS = 30;
/** How much ash lies in the cup: some after the first sitting, and never more than it holds. */
export const ashOf = (sats: Sat[]): number => 1 - Math.exp(-sats.reduce((all, { minutes }) => all + minutes, 0) / 60 / FILLS_HOURS);

export const withoutSat = (sats: Sat[], at: number): Sat[] => sats.filter((sat) => sat.at !== at);

/** With something written about one of them, or nothing any more. */
export const withWords = (sats: Sat[], at: number, words: string): Sat[] =>
  sats.map((sat) => {
    if (sat.at !== at) return sat;
    const { words: _, ...bare } = sat;
    return words.trim() ? { ...bare, words: words.trim() } : bare;
  });
