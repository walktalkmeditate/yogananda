import { type Saved, same } from "./saves.ts";

/** How a note was offered to others. */
export interface Offered {
  /** Only this can say what became of it, or take it back. */
  key: string;
  /** What others call whoever wrote it. */
  name: string;
  /** The note's own `on` when it was offered. */
  on: number;
  /** What the site knows it by. Without one, the site never answered, and may not have it. */
  id?: string;
}

/** What a reader wrote about words they saved. It stays on their own device unless they offer it. */
export interface Note {
  words: string;
  /** The sign they chose, one of the mala's 108. Without one, it is a plain flame. */
  sign?: string;
  /** When it was last changed, in milliseconds. */
  on: number;
  offered?: Offered;
}

/** How long a note can be, in letters, and how many sentences in a row it can be about. */
export const NOTE = { longest: 600, sentences: 6 };

type Words = Pick<Saved, "at" | "text">;

/** What was typed, without stray space. It is cut between two letters, never through one. */
export function tidy(typed: string): string {
  const clean = typed.replaceAll("\r\n", "\n").replace(/\n{3,}/g, "\n\n").trim();
  let cut = "";
  for (const letter of clean) {
    if (cut.length + letter.length > NOTE.longest) break;
    cut += letter;
  }
  return cut.trimEnd();
}

export const noteOn = (saves: Saved[], words: Words): Note | undefined => saves.find((one) => same(one, words))?.note;

/** One save of these sentences together, as many as a note can be about. */
export function reach(sentences: Omit<Saved, "on">[]): Omit<Saved, "on"> {
  const some = sentences.slice(0, NOTE.sentences);
  return { ...some[0]!, at: some.flatMap(({ at }) => at), text: some.map(({ text }) => text).join(" ") };
}

/**
 * Puts a note on these words, and saves them if they weren't. A note without words is taken away. If it was about
 * other sentences before, those are `was`, and it is still one note. Where another note already is, nothing changes.
 * One that was offered isn't taken away: the key that can take it back from others would go with it.
 */
export function write(saves: Saved[], one: Omit<Saved, "on">, note: Pick<Note, "words" | "sign">, now: number, was: Words = one): Saved[] {
  const words = tidy(note.words);
  if (!same(was, one) && noteOn(saves, was) && noteOn(saves, one)) return saves;
  const at = saves.findIndex((other) => same(other, was) || same(other, one));
  const offered = (noteOn(saves, was) ?? noteOn(saves, one))?.offered;
  if (!words && (at < 0 || offered)) return saves;
  const { note: _, ...plain } = one as Saved;
  const written: Saved = { ...plain, on: saves[at]?.on ?? now, ...(words && { note: { words, ...(note.sign && { sign: note.sign }), on: now, ...(offered && { offered }) } }) };
  if (at < 0) return [written, ...saves];
  return saves.flatMap((other, i) => (i === at ? [written] : same(other, was) || same(other, one) ? [] : [other]));
}
