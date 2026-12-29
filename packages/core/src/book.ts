/** A sentence of the book. Its italics are marked *so*. */
export interface Sentence {
  id: string;
  text: string;
}

export interface Block {
  id: string;
  type: "paragraph" | "stanza";
  units: Sentence[];
  note?: string;
}

export interface Chapter {
  number: number;
  title: string;
  blocks: Block[];
}

/** Where a reader is in the book, and when they were there, in milliseconds. */
export interface Place {
  at: string;
  on: number;
}

export interface Inked {
  text: string;
  italic: boolean;
}

export function inked(text: string): Inked[] {
  return text
    .split("*")
    .map((part, i) => ({ text: part, italic: i % 2 === 1 }))
    .filter((part) => part.text);
}

export const plainWords = (text: string): string => text.replaceAll("*", "");

/** The chapter that holds a sentence or a footnote, and its place in that chapter. */
export function placeIn(id: string): { chapter: number; anchor: string } | undefined {
  const [, chapter, anchor] = /^aoay\.1946\.ch(\d+)\.(b\d+\.(?:u\d+|note))$/.exec(id) ?? [];
  return chapter && anchor ? { chapter: Number(chapter), anchor } : undefined;
}

/** Which sentence a voice is in, or -1 before the first. `starts` says when each one begins. */
export function sentenceAt(starts: number[], seconds: number): number {
  let [low, high] = [0, starts.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (starts[middle]! <= seconds) low = middle + 1;
    else high = middle;
  }
  return low - 1;
}
