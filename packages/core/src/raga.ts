import type { Sat } from "./sats.ts";
import { dayOf, hourOf, type SkyYear } from "./sky.ts";

/**
 * "Each one of the six basic ragas has a natural correspondence with a certain hour of the day, season of the year, and a
 * presiding deity who bestows a particular potency." Chapter 15
 *
 * Pitches are in half steps from Sa, the home note. The notes of each raga and its turn are as they are usually taught today. Those
 * of Deepaka are lost or disputed: this is the form in the Bilawal scale. Megha has the plain form, without Ga and Dha.
 */
export interface Raga {
  id: RagaName;
  /** What the book says of it. */
  says: string;
  /** When it is played: the hour of the day, and the month of the year, from 0 for the middle of January. */
  hour: number;
  month: number;
  /** The notes it has on the way up, and on the way down, within an octave. */
  up: number[];
  down: number[];
  /** Where a phrase can come to rest. */
  rests: number[];
  /** A turn that it is known by. */
  turn: number[];
  /** The notes that are swung slowly. */
  sways: number[];
}
export type RagaName = "hindole" | "deepaka" | "megha" | "bhairava" | "sri" | "malkounsa";

export const RAGAS: Record<RagaName, Raga> = {
  hindole: { id: "hindole", says: "“. . . the Hindole Raga is heard only at dawn in the spring, to evoke the mood of universal love . . .” Chapter 15", hour: 5.5, month: 3, up: [0, 4, 6, 9], down: [0, 4, 6, 9, 11], rests: [0, 9, 4], turn: [9, 6, 4, 0], sways: [6] },
  deepaka: { id: "deepaka", says: "“. . . Deepaka Raga is played during the evening in summer, to arouse compassion . . .” Chapter 15", hour: 20.5, month: 5.5, up: [0, 4, 5, 7, 11], down: [0, 2, 4, 5, 7, 9, 10], rests: [0, 7, 4], turn: [4, 5, 7, 5, 4, 2, 0], sways: [4] },
  megha: { id: "megha", says: "“. . . Megha Raga is a melody for midday in the rainy season, to summon courage . . .” Chapter 15", hour: 13, month: 6.5, up: [0, 2, 5, 7, 10], down: [0, 2, 5, 7, 10], rests: [0, 5, 7], turn: [2, 5, 2, 7, 5, 2, 0], sways: [2] },
  bhairava: { id: "bhairava", says: "“. . . Bhairava Raga is played in the mornings of August, September, October, to achieve tranquillity . . .” Chapter 15", hour: 8.5, month: 8.3, up: [0, 1, 4, 5, 7, 8, 11], down: [0, 1, 4, 5, 7, 8, 11], rests: [0, 7, 5], turn: [4, 5, 1, 0], sways: [1, 8] },
  sri: { id: "sri", says: "“. . . Sri Raga is reserved for autumn twilights, to attain pure love . . .” Chapter 15", hour: 18, month: 9.8, up: [0, 1, 6, 7, 11], down: [0, 1, 4, 6, 7, 8, 11], rests: [0, 7, 1], turn: [1, 7, 6, 4, 1, 0], sways: [1] },
  malkounsa: { id: "malkounsa", says: "“. . . Malkounsa Raga is heard at midnights in winter, for valor.” Chapter 15", hour: 0, month: 0.3, up: [0, 3, 5, 8, 10], down: [0, 3, 5, 8, 10], rests: [0, 5], turn: [3, 5, 3, 0], sways: [3, 8] },
};
const ALL = Object.values(RAGAS);

export interface Tone {
  /** In seconds: when it begins, and how long it is held. */
  at: number;
  long: number;
  pitch: number;
  /** The note it slides up or down from. */
  from?: number;
  sways?: boolean;
  /** About 1. */
  loud: number;
  /** When the sitting began that it stands for, and the master at whose altar that was. */
  sat?: number;
  by?: string;
}
export interface Song {
  seconds: number;
  notes: Tone[];
}
export interface YearSong extends Song {
  /** In seconds: how long a day lasts, and when the first one begins. */
  beat: number;
  lead: number;
  /** When each week begins that has a sitting in it. Its home note is struck there. */
  weeks: number[];
  bells: { at: number }[];
  ragas: { at: number; raga: RagaName }[];
  /** Which day of the year it has come to, with its share. */
  dayAt(seconds: number): number;
}

const MONTH_DAYS = 365.2422 / 12;
/** How much the season counts for, beside the hour. */
const SEASON = 1.1;
const around = (from: number, to: number, whole: number): number => Math.abs(((((to - from) % whole) + whole * 1.5) % whole) - whole / 2) / (whole / 2);
const DAY_MS = 86_400_000;
const monthOf = (day: number): number => {
  const date = new Date(day * DAY_MS);
  return (day - Date.UTC(date.getUTCFullYear(), 0, 15) / DAY_MS) / MONTH_DAYS;
};

const farFrom = (sat: Pick<Sat, "at" | "ahead">, { hour, month }: Raga): number => around(hour, hourOf(sat), 24) + SEASON * around(month, monthOf(dayOf(sat)), 12);
const nearestTo = (far: (raga: Raga) => number): Raga => ALL.reduce((best, one) => (far(one) < far(best) ? one : best));
/** The raga whose hour and season are nearest to when somebody sat. */
export const ragaOf = (sat: Pick<Sat, "at" | "ahead">): Raga => nearestTo((raga) => farFrom(sat, raga));

const mod = (value: number, whole: number): number => ((value % whole) + whole) % whole;
/** All of a scale's notes from low to high, over three octaves. */
const ladder = (scale: number[]): number[] => [-12, 0, 12].flatMap((octave) => scale.map((note) => note + octave));
const nearest = (all: number[], to: number): number => all.reduce((best, one) => (Math.abs(one - to) < Math.abs(best - to) ? one : best));
const swaysOn = ({ sways }: Raga, pitch: number): boolean => sways.includes(mod(pitch, 12));

/** So many notes, up from one and down to another, and no higher than `top`. Each is next to the last, or next but one. */
function arch(raga: Raga, from: number, to: number, top: number, many: number): number[] {
  if (many <= 1) return [to];
  const [up, down] = [ladder(raga.up), ladder(raga.down)];
  const rising: number[] = [from];
  const falling: number[] = [to];
  while (rising.length + falling.length < many) {
    const [low, high] = [rising.at(-1)!, falling.at(-1)!];
    /* Whichever side is lower climbs on, until both have come to the top. Then they turn around each other there. */
    const isRising = low <= high;
    const [way, last] = isRising ? [up, low] : [down, high];
    const next = way.find((note) => note > last);
    const climbs = next !== undefined && next <= top;
    const beside = (isRising ? down : up).filter((note) => note < last).at(-1) ?? last;
    (isRising ? rising : falling).push(climbs ? next : beside);
  }
  return [...rising, ...falling.reverse()];
}

/** In seconds: how long a note of a single sitting's song is held, and the last one. */
const [HELD_S, LAST_S, BREATHES_S] = [1.05, 3.4, 0.5];
/** One more note for so many minutes, and the highest it goes for so many. */
const [MINUTES_A_NOTE, MOST_NOTES] = [9, 12];
const HIGHEST = 16;

/** One sitting as a song: it opens slowly from the home note, as high as it was long, makes the turn its raga is known by, and comes home. */
export function phraseOf(sat: Sat): Song {
  const raga = ragaOf(sat);
  const many = Math.min(MOST_NOTES, 4 + Math.round(sat.minutes / MINUTES_A_NOTE));
  const top = Math.min(HIGHEST, 4 + sat.minutes / 7);
  const opens = arch(raga, 0, raga.turn[0]!, Math.max(top, raga.turn[0]! + 1), many);
  const pitches = [...opens, ...raga.turn.slice(1)];
  let at = 0;
  const notes = pitches.map((pitch, i): Tone => {
    const isLast = i === pitches.length - 1;
    const rests = i === opens.length - 1;
    const share = mod(Math.floor(sat.at / 60_000) * (i + 3) * 7, 5) / 10;
    const long = isLast ? LAST_S : HELD_S * (swaysOn(raga, pitch) ? 1.5 : 0.8 + share) * (rests ? 1.6 : 1);
    const note: Tone = { at, long, pitch, loud: 0.86 + 0.14 * Math.sin((Math.PI * (i + 0.5)) / pitches.length), sat: sat.at };
    if (i && Math.abs(pitches[i - 1]! - pitch) <= 4 && !rests) note.from = pitches[i - 1]!;
    if (swaysOn(raga, pitch) && !isLast) note.sways = true;
    if (sat.by) note.by = sat.by;
    at += long + (rests ? BREATHES_S : 0);
    return note;
  });
  return { seconds: at, notes };
}

const WEEK = 7;
/** So many weeks stay in one raga. */
const STAYS_WEEKS = 4;
/** In seconds: the longest a day lasts in a new sky, how a whole year's become shorter, and the drone alone before the first and after the last. */
const [LONGEST_DAY_S, SHORTENS, LEAD_S, ENDS_S] = [2.2, 9.6, 3, 6];
/** After so many days away, each further one lasts only this share of a day. */
const [WAITS_DAYS, THEN] = [7, 0.12];
/** In days: how long a note is held for how many minutes. */
const MINUTES_A_DAY = 24;
/** An evening's is half a day after the morning's. */
const LATER = 0.5;

/** Where the melody is at home, in half steps, as a year goes by: low at first, higher and higher, and down again at the end. */
function height(along: number): number {
  const [low, high, peak] = [-5, 9, 0.8];
  return along < peak ? low + (high - low) * (along / peak) ** 0.9 : high - high * ((along - peak) / (1 - peak)) ** 1.4;
}

/**
 * A year as a garland of ragas. Each day is a beat, and a week is one round of seven, as in the rhythm called Rupak.
 * Each sitting is a note, which is held the longer the longer it was. A day without one is silent.
 * `brought` are the sittings that something came back from. A bell rings with each.
 */
export function songOf({ from, days, sats }: SkyYear, brought: number[] = []): YearSong {
  const beat = Math.min(LONGEST_DAY_S, SHORTENS / Math.sqrt(days));
  /* By their own days: whoever flies west can sit on the day before once more. */
  const sat = [...sats].sort((a, b) => dayOf(a) - dayOf(b) || a.at - b.at);
  const dayIn = (one: Sat): number => dayOf(one) - from;

  /* Long times away go by sooner. */
  const starts: number[] = [];
  const hasSat = new Set(sat.map(dayIn));
  for (let day = 0, at = LEAD_S, empty = 0; day <= days; day += 1) {
    starts.push(at);
    empty = hasSat.has(day) ? 0 : empty + 1;
    at += beat * (empty > WAITS_DAYS ? THEN : 1);
  }
  const ends = starts[days]!;

  const ofDay = new Map<number, number>();
  const begins = sat.map((one) => {
    const nth = ofDay.get(dayIn(one)) ?? 0;
    ofDay.set(dayIn(one), nth + 1);
    const many = sat.filter((other) => dayIn(other) === dayIn(one)).length;
    return starts[dayIn(one)]! + beat * (many > 2 ? nth / many : nth * LATER);
  });

  const weekOf = (one: Sat): number => Math.floor(dayIn(one) / WEEK);
  const ragas: YearSong["ragas"] = [];
  const ragaIn = new Map<number, Raga>();
  for (const block of new Set(sat.map((one) => Math.floor(weekOf(one) / STAYS_WEEKS)))) {
    const here = sat.filter((one) => Math.floor(weekOf(one) / STAYS_WEEKS) === block);
    const raga = nearestTo((one) => here.reduce((all, other) => all + farFrom(other, one), 0));
    ragaIn.set(block, raga);
    if (ragas.at(-1)?.raga !== raga.id) ragas.push({ at: begins[sat.indexOf(here[0]!)]!, raga: raga.id });
  }

  const notes: Tone[] = [];
  const weeks: number[] = [];
  let last = 0;
  for (const week of new Set(sat.map(weekOf))) {
    const here = sat.filter((one) => weekOf(one) === week);
    const raga = ragaIn.get(Math.floor(week / STAYS_WEEKS))!;
    const along = Math.min(1, (week * WEEK) / Math.max(WEEK, days - WEEK));
    const home = height(along);
    const rests = ladder(raga.rests);
    /* Where a phrase begins and ends, and how it turns, comes from when somebody sat and how long. */
    const own = here.reduce((all, one) => all + Math.floor(one.at / 60_000), 0);
    const to = nearest(rests, home + [0, -4, 4][own % 3]!);
    const steps = ladder(raga.up);
    const first = nearest(steps, last + (home > last ? 2 : -2));
    const longest = Math.max(...here.map(({ minutes }) => minutes));
    const top = Math.min(HIGHEST + 3, Math.max(first, to) + 3 + longest / 12);
    const pitches = arch(raga, first, to, top, here.length);
    weeks.push(starts[week * WEEK]!);
    here.forEach((one, i) => {
      const nth = sat.indexOf(one);
      const at = begins[nth]!;
      const pitch = pitches[i]!;
      const held = beat * Math.max(0.5, one.minutes / MINUTES_A_DAY);
      const next = begins[nth + 1] ?? Infinity;
      const note: Tone = { at, long: Math.min(held, next - at), pitch, loud: 0.8 + 0.2 * Math.min(1, one.minutes / 60), sat: one.at };
      if (next - at > held && held < beat) note.long = Math.min(beat, next - at);
      const before = notes.at(-1);
      if (before && before.pitch !== pitch && Math.abs(before.pitch - pitch) <= 5 && at - before.at - before.long < 0.05) note.from = before.pitch;
      if (swaysOn(raga, pitch) && note.long > 0.8) note.sways = true;
      if (one.by) note.by = one.by;
      notes.push(note);
    });
    last = to;
  }
  if (notes.length) notes.push({ at: Math.max(ends, notes.at(-1)!.at + notes.at(-1)!.long), long: ENDS_S - 1, pitch: 0, loud: 0.85, ...(Math.abs(notes.at(-1)!.pitch) <= 5 && notes.at(-1)!.pitch !== 0 && { from: notes.at(-1)!.pitch }) });

  return {
    seconds: (notes.at(-1)?.at ?? ends) + ENDS_S,
    notes,
    beat,
    lead: LEAD_S,
    weeks,
    bells: sat.flatMap(({ at }, i) => (brought.includes(at) ? [{ at: begins[i]! }] : [])),
    ragas,
    dayAt(seconds) {
      const day = Math.max(0, starts.filter((at) => at <= seconds).length - 1);
      const long = (starts[day + 1] ?? starts[day]! + beat) - starts[day]!;
      return Math.min(days, day + Math.min(1, Math.max(0, seconds - starts[day]!) / long));
    },
  };
}
