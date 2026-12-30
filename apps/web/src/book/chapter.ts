import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findRoot, loadBook } from "@yogananda/content";
import { placeIn, type Chapter } from "@yogananda/core";

/** Bytes: about four minutes of the voice. */
const PIECE = 2 * 1024 * 1024;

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

export function inPieces(sound: Uint8Array<ArrayBuffer>, length: number): Uint8Array<ArrayBuffer>[] {
  return Array.from({ length: Math.ceil(sound.length / length) }, (_, i) => sound.slice(i * length, (i + 1) * length));
}

export const piecesOf = (chapter: number): Uint8Array<ArrayBuffer>[] => inPieces(soundOf(chapter), PIECE);

/** What worker/pieces.ts needs to know to send a chapter's pieces as one file. */
export function wholeOf(chapter: number): string {
  const sound = soundOf(chapter);
  return JSON.stringify({ size: sound.length, piece: PIECE, tag: createHash("sha256").update(sound).digest("hex").slice(0, 16) });
}
export const levelsOf = (chapter: number): string => JSON.stringify({ levels: read(chapter).levels });
export const voiceOf = (chapter: number): string => `/voice/chapter-${chapter}.mp3`;

/** How fast the voice can read, for whoever finds it too slow. */
export const SPEEDS = [1, 1.25, 1.5, 1.75, 2];

/** Where a sentence can be read in the book, if it is from it. */
export function pageOf(id: string): string | undefined {
  const at = placeIn(id);
  return at && `/book/${at.chapter}/#${at.anchor}`;
}

/** A footnote's paragraphs, without the numbers the book gave it. */
export const notesOf = (note: string): string[][] =>
  note.split("\n\n").map((one) => one.replace(/^\d+-\d+: ?/, "").split("\n").filter(Boolean));
