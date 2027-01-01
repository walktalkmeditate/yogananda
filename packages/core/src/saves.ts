import { plainWords, type Sentence } from "./book.ts";
import type { Line } from "./lines.ts";
import type { Note } from "./notes.ts";

/** Words a visitor saved on their own device. */
export interface Saved {
  /** The sentences they come from. */
  at: string[];
  text: string;
  /** Whose words they are. A sentence of the book has none. */
  master?: string;
  /** A sentence of the book is kept as it's printed, with whatever quotation marks it has. */
  kind: Line["kind"] | "sentence";
  /** Where they come from, in words. */
  from: string;
  /** The day whose line they are, if they are one. */
  day?: string;
  /** When they were saved, in milliseconds. */
  on: number;
  /** What the reader wrote about them. */
  note?: Note;
}

type Words = Pick<Saved, "at" | "text">;

/** Two lines can be cut from one sentence, so the words count as well as the place. */
export const same = (a: Words, b: Words): boolean => a.text === b.text && a.at.join() === b.at.join();

export function isSaved(saves: Saved[], words: Words): boolean {
  return saves.some((one) => same(one, words));
}

export const toSave = ({ at, text, master, kind, day }: Line, from: string): Omit<Saved, "on"> => ({ at, text, master, kind, from, day });

export const sentenceToSave = ({ id, text }: Sentence, from: string): Omit<Saved, "on"> => ({ at: [id], text: plainWords(text), kind: "sentence", from });

export function save(saves: Saved[], one: Omit<Saved, "on">, now: number): Saved[] {
  return isSaved(saves, one) ? saves : [{ ...one, on: now }, ...saves];
}

export function unsave(saves: Saved[], words: Words): Saved[] {
  return saves.filter((one) => !same(one, words));
}
