/** Somewhere the book happens. */
export interface Stop {
  id: string;
  /** Its name as the book spells it. */
  name: string;
  /** Latitude and longitude. One of them is in no place at all. */
  at?: LatLon;
  /** The chapters in which something truly takes place there. */
  chapters: number[];
  /** What the book says about it: a sentence, by its id. */
  says: string;
}
export type LatLon = [lat: number, lon: number];

/** How much of its lamp burns, from 0 to 1. */
export const burning = ({ chapters }: Stop, finished: ReadonlySet<number>): number => chapters.filter((one) => finished.has(one)).length / chapters.length;

/** The places of each chapter, by its number and in its own order. */
export type Way = Record<number, string[]>;

/** A stretch of the way the book goes, between two places. */
export interface Leg {
  from: string;
  to: string;
  /** The chapters that have to be finished before someone knows it. */
  needs: number[];
}

/** From the first place of the book to its last. */
export function legsOf(way: Way): Leg[] {
  const stays = Object.entries(way).flatMap(([chapter, places]) => places.map((place) => ({ place, chapter: Number(chapter) })));
  return stays.slice(1).flatMap(({ place, chapter }, i) => {
    const before = stays[i]!;
    return before.place === place ? [] : [{ from: before.place, to: place, needs: [...new Set([before.chapter, chapter])] }];
  });
}

const DEGREE = Math.PI / 180;

/** Which way the straight line over the earth sets out, in degrees from north. East is to the right, and west is below 0. */
export function directionTo([fromLat, fromLon]: LatLon, [toLat, toLon]: LatLon): number {
  const [a, b, across] = [fromLat * DEGREE, toLat * DEGREE, (toLon - fromLon) * DEGREE];
  return Math.atan2(Math.sin(across) * Math.cos(b), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(across)) / DEGREE;
}
