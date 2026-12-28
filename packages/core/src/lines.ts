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

export function lineForMaster(lines: Line[], master: string, date: Date): Line | undefined {
  const theirs = lines.filter((line) => line.master === master);
  return lineForDay(theirs, date) ?? theirs[dayNumber(date) % theirs.length];
}
