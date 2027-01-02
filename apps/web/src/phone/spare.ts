import { backup, type Kept, merged, readBackup, type Sat, type Saved } from "@yogananda/core";

/** When something was let go of, or came back after that, by its name. The latest counts. */
export type LetGo = Record<string, { on: number; isGone: boolean }>;
/** Which installation of the app wrote a spare, and when. */
export interface Writer {
  by: string;
  at: number;
}
/** What goes along with the phone's own backup: a copy of all that is kept, and what was let go of, or else another phone would bring it back. */
export interface Spare extends Writer {
  kept: Kept;
  letGo: LetGo;
}

const nameOfSaved = ({ at, text }: Saved): string => `saved ${at.join()} ${text}`;
const nameOfNote = (one: Saved): string => `note on ${nameOfSaved(one)}`;
const nameOfSat = ({ at }: Sat): string => `sat ${at}`;
const namesIn = ({ saves, sats }: Kept): string[] => [...saves.map(nameOfSaved), ...saves.filter(({ note }) => note).map(nameOfNote), ...sats.map(nameOfSat)];

export const isEmpty = ({ saves, saints, finished, place, sats, settings }: Kept): boolean => ![saves, saints, finished, sats, Object.keys(settings)].some((all) => all.length) && !place;

/** Just as it would be read again from a spare, so that two of them can be compared. */
export const asInSpare = (kept: Kept): Kept => readBackup(backup(kept, 0))!;
export const spareOf = (kept: Kept, letGo: LetGo, { by, at }: Writer): string => JSON.stringify({ by, at, copy: backup(kept, at), letGo });

const isLetGo = (one: unknown): one is LetGo => typeof one === "object" && one !== null && Object.values(one).every((what: unknown) => typeof (what as LetGo[string])?.on === "number" && typeof (what as LetGo[string]).isGone === "boolean");

export function readSpare(spare: string): Spare | undefined {
  try {
    const { by, at, copy, letGo } = JSON.parse(spare) as Record<string, unknown>;
    const kept = typeof copy === "string" ? readBackup(copy) : undefined;
    return kept && typeof by === "string" && typeof at === "number" && isLetGo(letGo) ? { by, at, kept, letGo } : undefined;
  } catch {
    return undefined;
  }
}

/** Adds to `letGo` whatever was in the last spare and is gone by now, and whatever has come back. */
export function changed(last: Spare | undefined, kept: Kept, letGo: LetGo, now: number): LetGo {
  const here = new Set(namesIn(kept));
  const all = { ...letGo };
  for (const name of last ? namesIn(last.kept) : []) if (!here.has(name) && !all[name]?.isGone) all[name] = { on: now, isGone: true };
  for (const name of here) if (all[name]?.isGone) all[name] = { on: now, isGone: false };
  return all;
}

function latest(one: LetGo, other: LetGo): LetGo {
  const all = { ...one };
  for (const [name, what] of Object.entries(other)) if (what.on > (all[name]?.on ?? -Infinity)) all[name] = what;
  return all;
}

/** Words that were saved or written about after they were let go of were meant to stay. */
function without(all: Kept, letGo: LetGo): Kept {
  const isGone = (name: string, since = -Infinity): boolean => (letGo[name]?.isGone ?? false) && letGo[name]!.on >= since;
  const saves = all.saves
    .filter((one) => !isGone(nameOfSaved(one), Math.max(one.on, one.note?.on ?? 0)))
    .map((one): Saved => {
      const { note, ...words } = one;
      return note && isGone(nameOfNote(one), note.on) ? words : one;
    });
  return { ...all, saves, sats: all.sats.filter((one) => !isGone(nameOfSat(one))) };
}

/**
 * Adds what the spares hold that this app doesn't know, because it was deleted and put back, or is from an older backup, or because
 * another phone of theirs did it. `me` is what it wrote last, and undefined if it never has. Only then are things set as they were in a spare.
 */
export function takenIn(here: Kept, letGo: LetGo, spares: Spare[], me: Writer | undefined): { all: Kept; letGo: LetGo } {
  const unknown = spares.filter(({ by, at }) => by !== me?.by || at > me.at);
  const known = unknown.reduce((all, one) => latest(all, one.letGo), letGo);
  const all = unknown.reduce((sum, { kept }) => merged(sum, me === undefined ? kept : { ...kept, settings: { ...kept.settings, ...sum.settings } }), here);
  return { all: without(all, known), letGo: known };
}
