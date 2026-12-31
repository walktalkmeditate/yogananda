import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { findRoot, loadBook } from "@yogananda/content";
import { type Chapter, placeIn, type Scene, type Until } from "@yogananda/core";

/** When each sentence of a recorded chapter begins, in seconds, with the hash of its words, and how loud the voice is, 20 times a second. */
interface Recording {
  sentences: [id: string, starts: number, hash: string][];
  seconds: number;
  levels: number[];
}

const file = (chapter: number, kind: "mp3" | "json"): string =>
  join(findRoot(process.cwd()), "private", "voice", "chapters", `ch${String(chapter).padStart(2, "0")}.${kind}`);

const read = (chapter: number): Recording => JSON.parse(readFileSync(file(chapter, "json"), "utf8")) as Recording;

/** Whether a recording was made of the sentences the chapter has now. */
export function says({ sentences }: Pick<Recording, "sentences">, { blocks }: Pick<Chapter, "blocks">): boolean {
  const now = blocks.flatMap(({ units }) => units.map(({ id, hash }) => `${id} ${hash}`));
  return now.join() === sentences.map(([id, , hash]) => `${id} ${hash}`).join();
}

export function recordingOf(chapter: Chapter): Recording | undefined {
  if (!existsSync(file(chapter.number, "json"))) return undefined;
  const recording = read(chapter.number);
  return says(recording, chapter) ? recording : undefined;
}

export const recordedChapters = (): number[] => loadBook().filter(recordingOf).map(({ number }) => number);
export const soundOf = (chapter: number): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(file(chapter, "mp3")));

export const levelsOf = (chapter: number): string => JSON.stringify({ levels: read(chapter).levels });
/** Something that changes whenever the recording does. */
export const madeOf = (chapter: number): string => createHash("sha256").update(readFileSync(file(chapter, "json"))).digest("hex").slice(0, 16);
/** How large a chapter is to keep: its recording, and the photographs of the places in its scenes that no altar has. */
export function megabytesOf(chapter: number, scenes: Scene[] = []): number {
  const lands = join(findRoot(process.cwd()), "apps", "web", "src", "lands");
  const photographs = [...new Set(scenes.map(({ place }) => join(lands, `room-${place}.webp`)))].filter((one) => existsSync(one));
  return Math.ceil([file(chapter, "mp3"), ...photographs].reduce((all, one) => all + statSync(one).size, 0) / 1_000_000);
}
export const voiceOf = (chapter: number): string => `/voice/chapter-${chapter}.mp3`;

/** How fast the voice can read, for whoever finds it too slow. */
export const SPEEDS = [1, 1.25, 1.5, 1.75, 2];

/** When the voice can stop by itself, for whoever falls asleep to it. */
export const UNTIL: [Until, string][] = [
  ["never", "Never, read on"],
  ["chapter", "After this chapter"],
  ...[15, 30, 45].map((minutes): [Until, string] => [minutes, `In ${minutes} minutes`]),
  [60, "In an hour"],
];

/** How large the book's text can be. reading.css says how large that is. */
export const TEXT_SIZES: [size: number, shown: string, said: string][] = [
  [-1, "A", "Smaller"],
  [0, "A", "As it is"],
  [1, "A", "Larger"],
  [2, "A", "Larger still"],
  [3, "A", "Largest"],
];

/** Where a sentence can be read in the book, if it is from it. */
export function pageOf(id: string): string | undefined {
  const at = placeIn(id);
  return at && `/book/${at.chapter}/#${at.anchor}`;
}

/** A footnote's paragraphs, without the numbers the book gave it. */
export const notesOf = (note: string): string[][] =>
  note.split("\n\n").map((one) => one.replace(/^\d+-\d+: ?/, "").split("\n").filter(Boolean));
