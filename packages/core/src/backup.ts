import type { Place } from "./book.ts";
import { type Note, type Offered, tidy } from "./notes.ts";
import { allSats, isSat, type Sat } from "./sats.ts";
import { isSaved, same, type Saved } from "./saves.ts";
import { type Settings, settingsIn } from "./settings.ts";

/** What a reader would miss if this device were lost. */
export interface Kept {
  saves: Saved[];
  /** The chapters whose saint's lamp they lit. */
  saints: number[];
  /** The chapters they have come to the end of. */
  finished: number[];
  place?: Place;
  /** The sittings they have sat. */
  sats: Sat[];
  settings: Settings;
}

const VERSION = 1;

/** The file that carries it to another browser, or to the app. */
export function backup(kept: Kept, now: number): string {
  return `${JSON.stringify({ from: "yogananda.app", version: VERSION, on: new Date(now).toISOString(), ...kept }, null, 2)}\n`;
}

/** The last copy that was made here: when, and how many saints' lamps were in it, which don't say when they were lit. */
export interface Copied {
  at: number;
  saints: number;
}
/** So many new things, or so many days with at least one. */
const DUE = { things: 7, days: 30 };
const [MINUTE_MS, DAY_MS] = [60_000, 86_400_000];

/** Whether there is so much here that no copy has, that it would be a loss. */
export function isCopyDue({ saves, saints, sats }: Pick<Kept, "saves" | "saints" | "sats">, copied: Copied | undefined, now: number): boolean {
  const since = copied?.at ?? 0;
  const added = saves.filter(({ on }) => on > since).length + sats.filter(({ at, minutes }) => at + minutes * MINUTE_MS > since).length + Math.max(0, saints.length - (copied?.saints ?? 0));
  return added >= DUE.things || (added > 0 && copied !== undefined && now - copied.at > DUE.days * DAY_MS);
}

type Unknown = Record<string, unknown>;
const isRecord = (one: unknown): one is Unknown => typeof one === "object" && one !== null && !Array.isArray(one);
const isTextOrNone = (one: unknown): boolean => one === undefined || typeof one === "string";

function isSave(one: unknown): one is Saved {
  if (!isRecord(one)) return false;
  const { at, text, kind, from, on, master, day } = one;
  return (
    Array.isArray(at) &&
    at.every((id) => typeof id === "string") &&
    typeof text === "string" &&
    typeof from === "string" &&
    typeof on === "number" &&
    ["quote", "reflection", "sentence"].includes(kind as string) &&
    isTextOrNone(master) &&
    isTextOrNone(day)
  );
}

/** What an offering can be taken back with. With any other the site would answer nothing, and its note could never be removed. */
const KEY = /^[\w-]{40,64}$/;

function offeredIn(one: unknown): Offered | undefined {
  if (!isRecord(one)) return undefined;
  const { key, name, on, id } = one;
  if (typeof key !== "string" || !KEY.test(key) || typeof name !== "string" || typeof on !== "number" || !isTextOrNone(id)) return undefined;
  return { key, name, on, ...(id !== undefined && { id: id as string }) };
}

function noteIn(one: unknown): Note | undefined {
  if (!isRecord(one)) return undefined;
  const { words, sign, on } = one;
  const offered = offeredIn(one["offered"]);
  if (typeof words !== "string" || typeof on !== "number" || !(sign === undefined || typeof sign === "string") || !tidy(words)) return undefined;
  return { words: tidy(words), ...(sign && { sign }), on, ...(offered && { offered }) };
}

/** A note that is damaged is left out, and the words it was on are kept. */
function withItsNote({ note, ...one }: Saved): Saved {
  const read = noteIn(note);
  return read ? { ...one, note: read } : one;
}

const isPlace = (one: unknown): one is Place => isRecord(one) && typeof one["at"] === "string" && typeof one["on"] === "number";

const chaptersIn = (one: unknown): number[] => (Array.isArray(one) ? one.filter((chapter): chapter is number => Number.isInteger(chapter)) : []);

/** What a file holds, or undefined when it isn't one of ours. Anyone can edit a file, so each piece is checked. */
export function readBackup(file: string): Kept | undefined {
  let found: unknown;
  try {
    found = JSON.parse(file);
  } catch {
    return undefined;
  }
  if (!isRecord(found) || found["from"] !== "yogananda.app" || found["version"] !== VERSION) return undefined;
  const { saves, saints, finished, place, sats, settings } = found;
  return {
    saves: Array.isArray(saves) ? saves.filter(isSave).map(withItsNote) : [],
    saints: chaptersIn(saints),
    /* Whoever lit a saint's lamp has read their chapter. */
    finished: [...new Set([...chaptersIn(finished), ...chaptersIn(saints)])],
    ...(isPlace(place) && { place }),
    sats: Array.isArray(sats) ? allSats([], sats.filter(isSat)) : [],
    settings: settingsIn(settings),
  };
}

/** The round on the mala that was told last, as far as it has come. */
const further = (one: Settings["mala"], other: Settings["mala"]): Settings["mala"] =>
  one && other ? (one.day === other.day ? (one.pulls >= other.pulls ? one : other) : one.day > other.day ? one : other) : (one ?? other);

/** Adds what a backup holds to what is already here. Nothing here is lost, except that things are set as they are in the backup. */
export function merged(here: Kept, back: Kept): Kept {
  const kept = here.saves.map((one): Saved => {
    const theirs = back.saves.find((other) => same(other, one))?.note;
    if (!theirs) return one;
    const { offered: _, ...note } = theirs.on > (one.note?.on ?? 0) ? theirs : one.note!;
    /* Only its key can take an offering back, so the one that is here is never given up for another. */
    const [mine, other] = [one.note?.offered, theirs.offered];
    const offered = mine && (other?.key !== mine.key || mine.on >= other.on) ? mine : other;
    return { ...one, note: { ...note, ...(offered && { offered }) } };
  });
  const saves = [...kept, ...back.saves.filter((one) => !isSaved(here.saves, one))].sort((a, b) => b.on - a.on);
  const place = [here.place, back.place].filter((one) => one !== undefined).sort((a, b) => b.on - a.on)[0];
  const both = (kind: "saints" | "finished"): number[] => [...new Set([...here[kind], ...back[kind]])];
  const mala = further(here.settings.mala, back.settings.mala);
  const pressed = [here.settings.pressed, back.settings.pressed].filter((day) => day !== undefined).sort().at(-1);
  return { saves, saints: both("saints"), finished: both("finished"), ...(place && { place }), sats: allSats(here.sats, back.sats), settings: settingsIn({ ...here.settings, ...back.settings, ...(mala && { mala }), ...(pressed && { pressed }) }) };
}
