import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { findRoot, type Content } from "@yogananda/content";
import { captionOf, type Line } from "@yogananda/core";

/** A line with all a page needs to show it. */
export type Spoken = Line & { who: string; from: string; voice?: string };

const recording = (file: string): string => join(findRoot(process.cwd()), "private", "voice", "lines", file);

export const isRecorded = (day: string): boolean => existsSync(recording(`${day}.mp3`));

export const recordingOf = (file: string): Uint8Array<ArrayBuffer> => new Uint8Array(readFileSync(recording(file)));

export function spokenLines(lines: Line[], { masters, sources }: Pick<Content, "masters" | "sources">): Spoken[] {
  return lines.map((line) => ({
    ...line,
    who: masters.find(({ id }) => id === line.master)!.name,
    from: captionOf(line, sources[line.source]!.title),
    ...(isRecorded(line.day) && { voice: `/voice/${line.day}.mp3` }),
  }));
}

/** JSON that is safe inside a script element. */
export const json = (value: unknown): string => JSON.stringify(value).replaceAll("<", "\\u003c");
