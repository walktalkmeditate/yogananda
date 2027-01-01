/** A sentence of the book. Its italics are marked *so*. */
export interface Sentence {
  id: string;
  text: string;
}

export interface Block {
  id: string;
  type: "paragraph" | "stanza";
  /** `hash` changes when the words do. */
  units: (Sentence & { hash: string })[];
  note?: string;
}

export interface Chapter {
  id: string;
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

/** How many opening marks are missing before a text, and how many closing ones after it. */
function missing(text: string, open: string, close: string): [before: number, after: number] {
  let [before, after] = [0, 0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === open) after += 1;
    if (text[i] !== close) continue;
    /* The single closing mark is also the apostrophe. It closes something after a stop, or at the end of a quoted word. */
    const closes = close === "”" || /[.,!?]/.test(text[i - 1] ?? "") || (after > 0 && !/\p{L}/u.test(text[i + 1] ?? ""));
    if (closes && after) after -= 1;
    else if (closes) before += 1;
  }
  return [before, after];
}

/** A sentence taken out of a longer speech, given the quotation marks its neighbors hold. */
export function onItsOwn(text: string): string {
  const [doubleBefore, doubleAfter] = missing(text, "“", "”");
  const [before, after] = missing(text, "‘", "’");
  return "“".repeat(doubleBefore) + "‘".repeat(before) + text + "’".repeat(after) + "”".repeat(doubleAfter);
}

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
