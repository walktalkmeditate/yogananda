/** One line of a chant, with when each of its words is sung, in seconds. */
export interface SungLine {
  at: number;
  words: [word: string, at: number][];
}

/**
 * A chant goes inward: together, then softer, then within, where the tune is silent and only its words go by, and then
 * into silence. `stages` has when each of the last three begins, in seconds.
 */
export interface Chant {
  id: string;
  title: string;
  by: string;
  seconds: number;
  stages: { softer: number; within: number; silence: number };
  lines: SungLine[];
}

/** What a list of chants needs of each. */
export type ChantNamed = Pick<Chant, "id" | "title" | "by" | "seconds">;

/** How long before it is sung the first line can be read, and any other. */
const [FIRST_COMES_S, NEXT_COMES_S] = [3, 0.3];
/** How far inward the middle stages are, and how long the chant takes to reach each. */
const [SOFTER, WITHIN] = [0.34, 0.7];
const GOES_IN_S = 16;

/** How long the silence after a chant can be, in minutes. */
export const SILENCES = [0, 1, 5, 10, 20, 30];
export const USUAL_SILENCE = 5;

/** Which line is sung now, and how many of its words have been. */
export function sungAt({ lines, stages }: Pick<Chant, "lines" | "stages">, seconds: number): { line: number; words: number } | undefined {
  if (seconds >= stages.silence) return undefined;
  const line = lines.filter(({ at }, i) => at - (i ? NEXT_COMES_S : FIRST_COMES_S) <= seconds).length - 1;
  return line < 0 ? undefined : { line, words: lines[line]!.words.filter(([, at]) => at <= seconds).length };
}

/** How far inward the chant has gone, 0 to 1. */
export function inwardAt({ stages }: Pick<Chant, "stages">, seconds: number): number {
  const since = (from: number) => {
    const t = Math.min(1, Math.max(0, (seconds - from) / GOES_IN_S));
    return t * t * (3 - 2 * t);
  };
  return SOFTER * since(stages.softer) + (WITHIN - SOFTER) * since(stages.within) + (1 - WITHIN) * since(stages.silence);
}

/** A line's words, clause by clause, so that it can be broken where a singer breathes. */
export function clausesOf({ words }: Pick<SungLine, "words">): string[][] {
  const clauses: string[][] = [[]];
  words.forEach(([word], i) => {
    clauses.at(-1)!.push(word);
    if (/[,;:.!?”]$/.test(word) && i < words.length - 1) clauses.push([]);
  });
  return clauses;
}
