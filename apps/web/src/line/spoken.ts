import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findRoot, type Content } from "@yogananda/content";
import { captionOf, type Line } from "@yogananda/core";
import { pageOf } from "../book/chapter.ts";

/** A line with all a page needs to show it. `page` is where the book can be read from this line on. */
export type Spoken = Line & { who: string; from: string; voice?: string; page?: string };

const recording = (file: string): string => join(findRoot(process.cwd()), "private", "voice", "lines", file);

/** Whether the line can be heard. A recording made of other words, before the day's line changed, doesn't count. */
export function isRecorded({ day, text }: Pick<Line, "day" | "text">): boolean {
  const beside = recording(`${day}.json`);
  return existsSync(beside) && (JSON.parse(readFileSync(beside, "utf8")) as { line?: string }).line === text;
}

export const recordingOf = (file: string): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(recording(file)));

export function spokenLines(lines: Line[], { masters, sources }: Pick<Content, "masters" | "sources">): Spoken[] {
  return lines.map((line) => ({
    ...line,
    who: masters.find(({ id }) => id === line.master)!.name,
    from: captionOf(line, sources[line.source]!.title),
    ...(isRecorded(line) && { voice: `/voice/${line.day}.mp3` }),
    page: pageOf(line.at[0]!),
  }));
}

/** JSON that is safe inside a script element. */
export const json = (value: unknown): string => JSON.stringify(value).replaceAll("<", "\\u003c");
