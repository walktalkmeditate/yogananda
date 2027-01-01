import { createHash } from "node:crypto";
import type { Line } from "@yogananda/core";

/** A line that could be one of the year's 366. It has no date yet. */
export interface Candidate extends Omit<Line, "day"> {
  id: string;
  theme: string;
  /** A season, a feast or a time of day it would suit. */
  when?: string;
  /** Whom it was said to, or when, where that changes how it reads. */
  context?: string;
  /** Suggested for the year. The author's own choice wins. */
  lit: boolean;
}

export interface Pick {
  lit?: boolean;
  note?: string;
}

/** What the author has chosen, by line. "master:babaji" holds what they said about Babaji's lines as a whole. */
export type Picks = Record<string, Pick>;

export const NO_PICKS: Picks = {};

export const idOf = (master: string, text: string): string =>
  createHash("sha256")
    .update(`${master} ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()}`)
    .digest("hex")
    .slice(0, 12);

export const isLit = (line: Candidate, picks: Picks): boolean => picks[line.id]?.lit ?? line.lit;

export function withPick(picks: Picks, change: { id: string; lit?: unknown; note?: unknown }, lines: Candidate[]): Picks {
  const { id, lit, note } = change;
  if (!lines.some((line) => id === line.id || id === `master:${line.master}`)) throw new Error(`No line called ${id}`);
  if (lit !== undefined && typeof lit !== "boolean") throw new Error("lit is true or false");
  if (note !== undefined && typeof note !== "string") throw new Error("A note is words");
  return { ...picks, [id]: { ...picks[id], ...(lit === undefined ? {} : { lit }), ...(note === undefined ? {} : { note }) } };
}
