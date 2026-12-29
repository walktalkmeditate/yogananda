import { dayKey, dayNumber } from "./calendar.ts";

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

export function lineForDay(lines: Line[], date: Date): Line | undefined {
  const today = dayKey(date);
  return lines.find((line) => line.day === today);
}

/** The one line for the date, for every altar together. Until the year is full, the others take turns. */
export function lineOfTheDay(lines: Line[], date: Date): Line | undefined {
  return lineForDay(lines, date) ?? lines[dayNumber(date) % lines.length];
}

export function lineForMaster(lines: Line[], master: string, date: Date): Line | undefined {
  const theirs = lines.filter((line) => line.master === master);
  return lineForDay(theirs, date) ?? theirs[dayNumber(date) % theirs.length];
}

/** The line as it's shown. Only a master's own words wear quotation marks. */
export function asSpoken({ kind, text }: Line): string {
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
