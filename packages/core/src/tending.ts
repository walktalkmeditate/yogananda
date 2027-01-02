import type { Point } from "./air.ts";

/** The altar's day begins before dawn, so that a late night still belongs to the evening before it. */
export const BEGINS_AT_HOUR = 4;
const HOUR_MS = 3_600_000;

/** The day an altar is in, by the visitor's own clock, as year-month-day. */
export function altarDay(now: Date): string {
  const begun = new Date(now.getTime() - BEGINS_AT_HOUR * HOUR_MS);
  return [begun.getFullYear(), begun.getMonth() + 1, begun.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

const [GOES_S, RESTS_S] = [1.05, 0.25];
/** How long the flame takes from one lamp to the next, with the moment it rests there. */
export const DOWN_THE_LINE_S = GOES_S + RESTS_S;
/** How high it rises between two lamps, as a share of the way between them. */
const RISES = 0.2;

/** Where the flame that lights the lamps is after so many seconds, and how many lamps past the first it has reached. */
export function downTheLine(stops: Point[], seconds: number): { at: Point; reached: number } {
  const last = stops.length - 1;
  const leg = Math.min(last, Math.floor(seconds / DOWN_THE_LINE_S + 1e-9));
  const [from, to] = [stops[leg]!, stops[Math.min(last, leg + 1)]!];
  const passed = Math.min(1, (seconds - leg * DOWN_THE_LINE_S) / GOES_S);
  const along = passed * passed * (3 - 2 * passed);
  const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
  return {
    at: [from[0] + (to[0] - from[0]) * along, from[1] + (to[1] - from[1]) * along - RISES * far * Math.sin(Math.PI * along)],
    reached: Math.min(last, leg + (passed >= 1 ? 1 : 0)),
  };
}
