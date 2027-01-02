import { onItsOwn } from "./book.ts";
import { dayKey, dayNumber } from "./calendar.ts";
import type { Saved } from "./saves.ts";

export interface Line {
  /** The date it belongs to, as MM-DD. */
  day: string;
  master: string;
  /** A quote is the source's exact words. A reflection is ours, and is never shown as the master's. */
  kind: "quote" | "reflection";
  text: string;
  source: string;
  /** The sentences it comes from, or for a reflection, the story behind it. */
  at: string[];
}

export function lineForDay<T extends Pick<Line, "day">>(lines: T[], date: Date): T | undefined {
  const today = dayKey(date);
  return lines.find((line) => line.day === today);
}

/** The line for the date, out of these. When none of them belongs to it, they take turns. */
export function lineOfTheDay<T extends Pick<Line, "day">>(lines: T[], date: Date): T | undefined {
  return lineForDay(lines, date) ?? lines[dayNumber(date) % lines.length];
}

/** Words as they're shown. Only a master's own wear quotation marks, and a sentence of the book has the ones it was printed with. */
export function asSpoken({ kind, text }: Pick<Saved, "kind" | "text">): string {
  if (kind === "sentence") return onItsOwn(text);
  return kind === "quote" ? `“${text.replaceAll("“", "‘").replaceAll("”", "’")}”` : text;
}

/** Where a line comes from, in words. A reflection always says that it is ours. */
export function captionOf(line: Line, title: string): string {
  const place = placeOf(line.at[0] ?? "", title);
  return line.kind === "reflection" ? `Our reflection on ${place}` : place;
}

function placeOf(sentence: string, title: string): string {
  const chapter = /\.ch(\d+)\./.exec(sentence)?.[1];
  if (chapter) return `${title}, chapter ${Number(chapter)}`;
  const page = /\.p(\d+)$/.exec(sentence)?.[1];
  if (page) return `${title}, page ${page}`;
  const [, gospel, verse] = /^kjv\.([a-z]+)\.(\d+\.\d+)$/.exec(sentence) ?? [];
  if (!gospel || !verse) return title;
  return `${gospel[0]!.toUpperCase()}${gospel.slice(1)} ${verse.replace(".", ":")}, ${title}`;
}
