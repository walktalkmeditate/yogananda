import type { Note, Offered } from "./notes.ts";
import { same, type Saved } from "./saves.ts";

/** What someone left about words, as everyone can read it. */
export interface Left {
  id: string;
  at: string[];
  words: string;
  name: string;
  /** One of the mala's signs, or nothing for a plain flame. */
  sign: string;
  /** On a daily line, the words it is about. A day can be given another line later. */
  about?: string;
}

/** Marks the note on these words as offered, or as taken back. */
export function offeredAs(saves: Saved[], words: Pick<Saved, "at" | "text">, offered: Offered | undefined): Saved[] {
  return saves.map((one) => {
    if (!one.note || !same(one, words)) return one;
    const { offered: _, ...note } = one.note;
    return { ...one, note: { ...note, ...(offered && { offered }) } };
  });
}

/** The words whose note was offered with this key. */
export const holding = (saves: Saved[], key: string): Saved | undefined => saves.find(({ note }) => note?.offered?.key === key);

/** Whether a note reads otherwise now than when it was offered. */
export const isChanged = ({ on, offered }: Note): boolean => offered !== undefined && offered.on !== on;

/** What others left, together where it is about the same words, in the order it was left. One's own is left out. */
export function gathered(left: Left[], own: string[]): Left[][] {
  const places = new Map<string, Left[]>();
  for (const one of left) {
    if (own.includes(one.id)) continue;
    const place = one.at.join();
    places.set(place, [...(places.get(place) ?? []), one]);
  }
  return [...places.values()];
}
