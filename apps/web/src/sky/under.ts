import { nearestArc, type Sat, type SkyYear } from "@yogananda/core";
import { besideOf, type Eye, placeIn, seen, type View } from "./view.ts";
import { fromYear, LENS, RING, toward, wrap } from "./worlds.ts";

/** In pixels: how near a finger has to come to an arc, and to the middle. */
const [FINDS_PX, MIDDLE_PX] = [24, 30];
/** From how near to how far single arcs can be told apart, and from where to where years can, in radii of a year. */
const [ARCS, YEARS] = [[0.3, 6], [1.8, 60]] as const;
/** From so much further than where all of a year is seen, a touch on it comes back to it. */
const FURTHER = 1.6;
/** Somebody who is only this far past a place is still there, as powers of e. */
const [PAST_HOME, PAST_SEATED] = [0.7, 0.5];

/** Where a touch on the middle leads: from a year and its star to whoever sits there, and from there and the galaxies to the year in their heart. */
export function nextIn(far: number, home: number, seated: number): number {
  const at = wrap(far);
  const isInStar = at < home + PAST_HOME || at > seated + PAST_SEATED;
  return toward(far, isInStar ? seated : home, -1);
}

export interface Sky {
  view: View;
  turn: Pick<Eye, "yaw" | "pitch">;
  turned: number;
  far: number;
  front: number;
  years: SkyYear[];
}
export type Under = "middle" | { sat: Sat } | { year: number } | undefined;

/** What somebody means who touches the sky there. */
export function under({ view, turn, turned, far, front, years }: Sky, x: number, y: number): Under {
  const away = fromYear(far);
  const eye = { ...turn, away };
  const wide = (size: number, deep: number): number => (size * LENS * view.half) / deep;
  if (Math.hypot(x - view.x, y - view.y) < Math.max(MIDDLE_PX, wide(RING, away))) return "middle";
  const year = years[front];
  if (!year || away > YEARS[1]) return undefined;
  const { out = Infinity, turn: round = 0 } = placeIn(view, eye, turned, x, y) ?? {};
  if (away > ARCS[0] && away < ARCS[1]) {
    const sat = nearestArc(year, out, round, FINDS_PX / wide(1, away));
    if (sat) return { sat };
  }
  if (out < 1) return away > view.home * FURTHER ? { year: front } : undefined;
  if (away < YEARS[0]) return undefined;
  let [nearest, best]: [number, number | undefined] = [1, undefined];
  years.forEach((_, i) => {
    const place = besideOf(i - front);
    const at = seen(view, eye, [place.x, place.y, place.z]);
    if (i === front || !place.shown || at.deep <= 0) return;
    const off = Math.hypot(x - at.x, y - at.y) / Math.max(FINDS_PX, wide(place.size, at.deep));
    if (off < nearest) [nearest, best] = [off, i];
  });
  return best === undefined ? undefined : { year: best };
}
