/** What a scene can change little by little. Each stays as it is until another scene changes it. */
export interface Levels {
  /** The hour of the story. It can go past 24, into the next day. */
  hour: number;
  /** How far eyes are closed: the world grows dark. */
  inward: number;
  /** How far the inner light has formed in that dark. */
  light: number;
  /** How far the wonder of the place has gathered, and how near it is. */
  wonder: number;
  near: number;
  /** How high a fire burns there. */
  fire: number;
  /** From the black and white of an old photograph to the colors of life. */
  color: number;
  /** A light like the moon's around whoever is seen. */
  moonlight: number;
  /** How far the sky has clouded over, beyond what is usual at that place, and how hard it rains. */
  clouds: number;
  rain: number;
  /** How far everything there has melted into light. */
  melts: number;
}

/** A scene of a chapter, which begins with a sentence. */
export interface Scene extends Partial<Levels> {
  from: string;
  /** How many seconds its levels take to come. */
  over?: number;
  /** Where it is, or "dark". */
  place?: string;
  /** Who or what comes out of the dark, or "nobody". */
  seen?: string;
  /** Someone calls, and the mountains answer. */
  calls?: boolean;
}

/** A scene, and when the voice comes to it, in seconds. */
export type Cue = Omit<Scene, "from"> & { at: number };

export interface Shown extends Levels {
  place: string | undefined;
  /** How far the place has come up out of the dark, 0 to 1. */
  up: number;
  seen: string | undefined;
  seenHow: number;
}

export const [DARK, NOBODY] = ["dark", "nobody"];
const AT_FIRST: Levels = { hour: 12, inward: 0, light: 0, wonder: 0, near: 0, fire: 0, color: 0, moonlight: 0, clouds: 0, rain: 0, melts: 0 };
const OVER_S = 6;
/** How long a place and a face take to go, and then to come, in seconds. */
const PLACE = { goes: 2.5, comes: 6 };
const FACE = { goes: 2.2, comes: 3.2 };
/** Someone who moves along the chapter skips what lies between. */
const LISTENING_S = 3;

const smooth = (t: number): number => {
  const within = Math.min(1, Math.max(0, t));
  return within * within * (3 - 2 * within);
};

function levelAt(cues: Cue[], what: keyof Levels, seconds: number): number {
  let [from, to, began, over] = [AT_FIRST[what], AT_FIRST[what], 0, 0];
  let place: string | undefined;
  const reached = (at: number): number => {
    const t = over ? Math.min(1, (at - began) / over) : 1;
    /* The sun keeps its pace, and everything else comes and goes gently. */
    return from + (to - from) * (what === "hour" ? t : smooth(t));
  };
  for (const cue of cues) {
    const next = cue[what];
    if (cue.at > seconds) break;
    const [left, isElsewhere] = [place, cue.place !== undefined && cue.place !== place];
    place = cue.place ?? place;
    if (next === undefined) continue;
    /* A place goes in its own hour, and the next one comes up in the one that is told of it. */
    if (what === "hour" && isElsewhere) {
      const gone = cue.at + (left === undefined || left === DARK ? 0 : PLACE.goes);
      if (seconds < gone) return reached(seconds);
      [from, to, began, over] = [next, next, gone, 0];
      continue;
    }
    [from, to, began, over] = [reached(cue.at), next, cue.at, cue.over ?? (cue.at ? OVER_S : 0)];
  }
  return reached(seconds);
}

/** One thing at a time: the one before goes, and then the next one comes. */
function oneAt(cues: Cue[], what: "place" | "seen", none: string, seconds: number, { goes, comes }: typeof PLACE): [one: string | undefined, how: number] {
  let [before, now, began]: [string | undefined, string | undefined, number] = [undefined, undefined, 0];
  for (const cue of cues) {
    if (cue.at > seconds) break;
    const next = cue[what] === none ? undefined : cue[what];
    if (cue[what] === undefined || next === now) continue;
    [before, now, began] = [now, next, cue.at];
  }
  const since = seconds - began;
  const leaving = before === undefined ? 0 : goes;
  if (since < leaving) return [before, 1 - smooth(since / goes)];
  return now === undefined ? [undefined, 0] : [now, smooth((since - leaving) / comes)];
}

/** What is shown at a moment of the chapter. It depends on nothing else, so a listener can go anywhere in it. */
export function shownAt(cues: Cue[], seconds: number): Shown {
  const [place, up] = oneAt(cues, "place", DARK, seconds, PLACE);
  const [seen, seenHow] = oneAt(cues, "seen", NOBODY, seconds, FACE);
  const levels = Object.fromEntries((Object.keys(AT_FIRST) as (keyof Levels)[]).map((what) => [what, levelAt(cues, what, seconds)])) as unknown as Levels;
  return { ...levels, place, up, seen, seenHow };
}

/** The place the voice is in, and those it comes to in this many seconds, or else the next one, or the last. Whoever draws them can have them ready in time. */
export function placesFrom(cues: Cue[], seconds: number, ahead: number): string[] {
  const all = cues.flatMap(({ at, place }) => (place === undefined ? [] : [{ at, place }]));
  const now = all.filter(({ at }) => at <= seconds).at(-1);
  const lands = all.filter(({ place }) => place !== DARK);
  const coming = lands.filter(({ at }) => at > seconds);
  const soon = [...(now && now.place !== DARK ? [now] : []), ...coming.filter(({ at }) => at <= seconds + ahead)];
  const some = soon.length ? soon : [coming[0] ?? lands.at(-1)].filter((one) => one !== undefined);
  return [...new Set(some.map(({ place }) => place))];
}

/** Whether the voice came to a call since the last time. */
export const callsBetween = (cues: Cue[], before: number, now: number): boolean =>
  now > before && now - before < LISTENING_S && cues.some(({ calls, at }) => calls === true && at > before && at <= now);

/** The places a scene can be in: the lands of the altars, and more photographs of the same time. content/scenes/README.md says what is seen in each. */
export const LANDS = [
  ...["country", "galilee", "himalaya", "benares", "hooghly", "encinitas", "within"] as const,
  ...["agra", "bavaria", "bombay", "boston", "california", "deodars", "egypt", "jerusalem", "lahore", "london", "sea", "ships", "south", "srinagar", "street", "village"] as const,
] as const;
export type LandName = (typeof LANDS)[number];
