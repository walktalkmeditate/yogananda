import { dayKey } from "./calendar.ts";
import { fullMoonIn, moonPhase } from "./moon.ts";
import { BEGINS_AT_HOUR } from "./tending.ts";

/** What an altar is dressed in. */
export type Dress = "gold" | "christmas" | "white";

/** A day when some altars are dressed for it. */
export interface Occasion {
  id: string;
  /** What the day is called, and what is said to someone who comes. */
  name: string;
  says: string;
  /** Whose altars. The altar of five is dressed for all of them. */
  places: string[];
  wears: Dress;
  /** Whether lamps fill the land. */
  lamps: boolean;
}

const EVERYONE = ["jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];

const born = (id: string, name: string, year: number): Occasion => ({ id: `${id}-birthday`, name: `${name}’s birthday, ${year}`, says: `Today is ${name}’s birthday. He was born in ${year}.`, places: [id], wears: "gold", lamps: true });
const died = (id: string, name: string, year: number): Occasion => ({ id: `${id}-passing`, name: `The day ${name} died, ${year}`, says: `On this day in ${year}, ${name} left his body.`, places: [id], wears: "white", lamps: true });

/**
 * Two of the birthdays, and two of the passings, are in the Autobiography's own notes (chapters 12, 32, 36 and 42).
 * Nobody knows when Babaji was born. July 25 is kept for the visit in chapter 37, whose exact day isn't known either.
 */
const DAYS: Record<string, Occasion> = {
  "01-05": born("yogananda", "Yogananda", 1893),
  "03-07": died("yogananda", "Yogananda", 1952),
  "03-09": died("sri-yukteswar", "Sri Yukteswar", 1936),
  "05-10": born("sri-yukteswar", "Sri Yukteswar", 1855),
  "07-25": { id: "babaji-day", name: "Babaji’s day, for his visit to Yogananda in 1920", says: "Today is Babaji’s day. In 1920 he came to Yogananda’s door. Chapter 37", places: ["babaji"], wears: "gold", lamps: true },
  "09-26": died("lahiri-mahasaya", "Lahiri Mahasaya", 1895),
  "09-30": born("lahiri-mahasaya", "Lahiri Mahasaya", 1828),
  "12-25": { id: "christmas", name: "Christmas", says: "Today is Christmas.", places: ["jesus"], wears: "christmas", lamps: true },
};
const GURU_PURNIMA: Occasion = { id: "guru-purnima", name: "Guru Purnima, the full moon that honors teachers", says: "Today is Guru Purnima, the full moon that honors teachers.", places: EVERYONE, wears: "gold", lamps: true };
const FULL_MOON: Occasion = { id: "full-moon", name: "The full moon", says: "Tonight the moon is full.", places: [...EVERYONE, "within"], wears: "white", lamps: false };

/**
 * India honors its teachers at July's full moon, on the day whose sunrise comes before it.
 * Sunrise there is near 5:30 and India runs 5:30 ahead of UTC, so that day is the full moon's UTC date.
 */
const isGuruPurnima = (day: Date): boolean => dayKey(day) === `07-${String(fullMoonIn(day.getFullYear(), 7).getUTCDate()).padStart(2, "0")}`;

/** Whether the moon is nearer to full at the end of this day than at the end of the one before or after. */
function isFullestAfter(day: Date): boolean {
  const off = (later: number) => Math.abs(moonPhase(new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1 + later)) - 0.5);
  return off(0) < off(-1) && off(0) <= off(1) && off(0) < 0.1;
}

/** What is kept at a place at this moment, by the visitor's own clock. "altar" is the altar of five. */
export function occasionAt(place: string, now: Date): Occasion | undefined {
  /* A day begins at midnight, and its night belongs to it until the altar's next morning. */
  const evening = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - BEGINS_AT_HOUR);
  const kept = [now, evening].flatMap((day) => (isGuruPurnima(day) ? [GURU_PURNIMA] : (DAYS[dayKey(day)] ?? [])));
  if (isFullestAfter(evening)) kept.push(FULL_MOON);
  return kept.find(({ places }) => place === "altar" || places.includes(place));
}
