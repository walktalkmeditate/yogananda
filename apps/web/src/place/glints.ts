interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface Point {
  x: number;
  y: number;
}

/** How near an edge of the view a glint may come. A finger still finds all of it there. */
const EDGE = 24;
/** How far from the picture a glint waits, and how near it may come by itself. */
const CLEAR = 26;
const NEAR = 14;
/** Room for a finger. */
export const FINGER = 44;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = (ways: Point[], to: Point) =>
  ways.reduce((best, way) => (distance(way, to) < distance(best, to) ? way : best));

const inView = (at: Point, width: number) => at.x >= EDGE && at.x <= width - EDGE && at.y >= CLEAR;
const covered = (at: Point, boxes: Box[]) =>
  boxes.some((box) => at.x > box.left - NEAR && at.x < box.right + NEAR && at.y > box.top - NEAR && at.y < box.bottom + NEAR);

/**
 * Where a story's glint goes, in pixels. The picture and what stands beside it cover part of the land,
 * so a glint that would be behind one, or out of view, waits at the nearest place a finger can reach.
 */
export function inTheOpen(at: Point, boxes: Box[], width: number): Point {
  const x = Math.min(width - EDGE, Math.max(EDGE, at.x));
  const here = { x, y: at.y };
  if (!covered(here, boxes)) return here;
  const waysOut = (from: Point) =>
    boxes
      .flatMap((box) => [
        { x: Math.max(EDGE, box.left - CLEAR), y: from.y },
        { x: from.x, y: box.top - CLEAR },
        { x: box.right + CLEAR, y: from.y },
      ])
      .filter((way) => inView(way, width));
  const near = waysOut(here);
  const ways = [...near, ...near.flatMap(waysOut)].filter((way) => !covered(way, boxes));
  return ways.length ? nearest(ways, here) : here;
}

/** Places every glint in a land, a finger's width apart. The one with the least room to move goes first. */
export function placeGlints(glints: Point[], boxes: Box[], width: number): Point[] {
  const placed = new Map<number, Point>();
  const wanted = glints.map((at, i) => ({ i, at: inTheOpen(at, boxes, width) }));
  for (const { i, at } of wanted.toSorted((a, b) => b.at.x - a.at.x)) {
    const crowds = (way: Point) =>
      [...placed.values()].some((other) => Math.abs(other.x - way.x) < FINGER && Math.abs(other.y - way.y) < FINGER);
    const ways = [...placed.values()]
      .flatMap((other) => [
        { x: other.x - FINGER, y: at.y },
        { x: other.x + FINGER, y: at.y },
        { x: at.x, y: other.y - FINGER },
        { x: at.x, y: other.y + FINGER },
      ])
      .filter((way) => inView(way, width) && !covered(way, boxes) && !crowds(way));
    placed.set(i, crowds(at) && ways.length ? nearest(ways, at) : at);
  }
  return glints.map((_, i) => placed.get(i)!);
}
