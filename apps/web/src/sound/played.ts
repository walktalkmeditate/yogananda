import type { Song, Tone, YearSong } from "@yogananda/core";

/** The recordings there are of each instrument, by their pitch. tools/chants/notes.py made them. */
const KEPT = {
  flute: [60, 64, 69, 72, 76, 81, 84],
  harp: [38, 44, 50, 56, 62, 68, 74, 80, 86],
  cello: [40, 47, 53, 60, 67],
  viola: [52, 59, 65, 72, 79],
  bell: [76],
} as const;
type Instrument = keyof typeof KEPT;
/** In seconds: how long a recording of one that can hold a note lasts until it fades, and its middle, from where it goes on for longer notes. */
const [HOLDS_S, MIDDLE_S, OVER_S] = [4.1, 1.6, 0.4];
/** A note that grows out of the one before it leaves out its first breath. */
const BREATH_S = 0.06;
/** The flute is a low one: each note is from a recording so many half steps higher, slowed. */
const FLUTE_ABOVE = 4;

/** Sa, the home note: D above middle C. */
const SA = 62;
const OCTAVE = 12;
type Voice = [instrument: Instrument, up: number, loud: number, side: number];
/** What plays at the altar of all five, and at whose own: how many half steps higher, how loud, and how far to one side. */
const ALONE: Voice[] = [["flute", 0, 1, 0]];
const VOICES: Record<string, Voice[]> = {
  babaji: [["flute", 0, 1, 0.15]],
  jesus: [["harp", 0, 1.5, -0.2], ["harp", OCTAVE, 0.5, 0.2]],
  "lahiri-mahasaya": [["viola", -OCTAVE, 1, -0.15]],
  "sri-yukteswar": [["cello", -OCTAVE, 1, 0.1]],
  yogananda: [["viola", 0, 0.8, 0.1], ["flute", 0, 0.35, -0.1]],
};
/** The home note on the harp, from below, as each week begins. */
const HOME_NOTE: [pitch: number, later: number, loud: number, side: number][] = [[SA - 24, 0, 0.26, -0.3], [SA - 12, 0.05, 0.21, -0.05], [SA - 5, 0.11, 0.16, 0.2]];
/** Low strings hold it until the next week, if that comes soon. */
const LOW_NOTE: [instrument: Instrument, pitch: number, loud: number, side: number][] = [["cello", SA - 24, 0.17, 0.2], ["viola", SA - 5, 0.07, -0.25]];
const SOON_S = 6;
const BELL = { pitch: SA + OCTAVE, long: 7, loud: 0.2, side: 0.25 };
const TUNE = 0.9;

/** In seconds: how long the drone is alone before the song of one sitting, and how long the last of any dies away. */
const [ALONE_S, DIES_S] = [2.5, 5];
/** In seconds: how soon a plucked note, one at the end of a phrase, and any other is gone after it was let go. */
const FALLS = { plucked: 2.4, last: 0.5, other: 0.16 };
const SLIDE_S = 0.34;
/** The waver of a note that is held, and how far and how often one is swung, in half steps and times a second. */
const [WAVER, SWING] = [{ wide: 0.14, often: 4.8 }, { wide: 0.42, often: 1.35 }];
/** How finely all that is drawn. */
const A_SECOND = 100;
/** Two notes are apart if there is as much silence between them, in seconds. */
const APART_S = 0.1;

/** One recording, played once. */
export interface Stroke {
  /** Its name, and the instrument and pitch of it. */
  note: string;
  at: number;
  long: number;
  /** Where in the recording it begins, in seconds. */
  from: number;
  /** How fast it is played and how loud, all along it. */
  rate: Float32Array<ArrayBuffer>;
  loud: Float32Array<ArrayBuffer>;
  side: number;
  isTune: boolean;
}
export interface Played {
  /** In the order in which they begin. */
  strokes: Stroke[];
  /** In seconds: when the song itself begins, and when all of it has died away. */
  begins: number;
  seconds: number;
}

const near = (value: number, from: number, over: number): number => Math.min(1, Math.max(0, (value - from) / over));
const rises = (share: number): number => Math.sin((share * Math.PI) / 2);
const drawn = (seconds: number, how: (t: number) => number): Float32Array<ArrayBuffer> => {
  const many = Math.max(2, Math.ceil(seconds * A_SECOND) + 1);
  return Float32Array.from({ length: many }, (_, i) => how((i / (many - 1)) * seconds));
};

interface Held {
  instrument: Instrument;
  pitch: number;
  at: number;
  long: number;
  loud: number;
  side: number;
  /** In seconds: how soon it is there, and gone. */
  comes: number;
  goes: number;
  from?: number;
  /** How far it is from its pitch, in half steps, so many seconds after it began. */
  bent?: (t: number) => number;
  isTune?: boolean;
}

/** A note as one recording, or more than one if it outlasts that. */
function strokesOf({ instrument, pitch, at, long, loud, side, comes, goes, from = 0, bent = () => 0, isTune = false }: Held): Stroke[] {
  const wanted = pitch + (instrument === "flute" ? FLUTE_ABOVE : 0);
  const kept = KEPT[instrument].reduce<number>((best, one) => (Math.abs(one - wanted) < Math.abs(best - wanted) ? one : best), Infinity);
  const speed = 2 ** ((pitch - kept) / OCTAVE);
  const isPlucked = instrument === "harp" || instrument === "bell";
  const whole = long + goes;
  const strokes: Stroke[] = [];
  for (let [begins, skips] = [0, from]; ; skips = MIDDLE_S) {
    const ends = isPlucked ? whole : Math.min(whole, begins + (HOLDS_S - skips) / speed);
    const [start, isFirst, isLast] = [begins, begins === 0, ends === whole];
    const shares = (t: number): number => (isFirst ? rises(near(t, 0, comes)) : rises(near(t, start, OVER_S))) * (isLast ? rises(1 - near(t, long, goes)) : rises(near(-t, -ends, OVER_S)));
    strokes.push({
      note: `${instrument}-${kept}`,
      at: at + start,
      long: ends - start,
      from: skips,
      rate: drawn(ends - start, (t) => speed * 2 ** (bent(start + t) / OCTAVE)),
      loud: drawn(ends - start, (t) => loud * shares(start + t)),
      side,
      isTune,
    });
    if (isLast) return strokes;
    begins = ends - OVER_S;
  }
}

/** A note of the tune slides in from the one before, and wavers a little or is swung, as a voice does. */
function bend({ pitch, from, long, sways }: Tone): (t: number) => number {
  const slide = Math.min(SLIDE_S, 0.45 * long);
  return (t) => {
    const slides = from === undefined ? 0 : (from - pitch) * (0.5 + 0.5 * Math.cos(Math.PI * near(t, 0, slide)));
    const [{ wide, often }, comes] = sways ? [SWING, near(t, 0.15, 0.4)] : [WAVER, near(t, 0.5, 0.8)];
    return slides + wide * Math.sin(2 * Math.PI * often * t) * comes;
  };
}

/** A song as the recordings that it is played with. */
export function played(song: Song & Partial<YearSong>): Played {
  const begins = song.lead === undefined ? ALONE_S : 0;
  const { notes, weeks = [0], bells = [] } = song;
  const strokes = notes.flatMap((tone, i) => {
    const next = notes[i + 1];
    const isLast = !next || next.at - tone.at - tone.long > APART_S;
    const isFresh = tone.from === undefined;
    return (VOICES[tone.by ?? ""] ?? ALONE).flatMap(([instrument, up, loud, side]) => {
      const [at, pitch] = [tone.at + begins, SA + tone.pitch + up];
      const how = { instrument, pitch, at, long: tone.long, loud: TUNE * loud * tone.loud, side, isTune: true };
      if (instrument === "harp") return strokesOf({ ...how, comes: 0.002, goes: FALLS.plucked });
      return strokesOf({ ...how, comes: isFresh ? 0.045 : 0.09, goes: isLast ? FALLS.last : FALLS.other, from: isFresh ? 0 : BREATH_S, bent: bend(tone) });
    });
  });
  weeks.forEach((at, i) => {
    for (const [pitch, later, loud, side] of HOME_NOTE) strokes.push(...strokesOf({ instrument: "harp", pitch, at: at + begins + later, long: 2.6, loud, side, comes: 0.002, goes: 1.2 }));
    const long = (weeks[i + 1] ?? song.seconds - 4) - at;
    if (song.weeks && long > 0 && long < SOON_S) for (const [instrument, pitch, loud, side] of LOW_NOTE) strokes.push(...strokesOf({ instrument, pitch, at, long, loud, side, comes: 0.9, goes: 1.1 }));
  });
  for (const { at } of bells) strokes.push(...strokesOf({ instrument: "bell", pitch: BELL.pitch, at, long: BELL.long, loud: BELL.loud, side: BELL.side, comes: 0.002, goes: 3 }));
  return { strokes: strokes.sort((a, b) => a.at - b.at), begins, seconds: begins + song.seconds + DIES_S };
}
