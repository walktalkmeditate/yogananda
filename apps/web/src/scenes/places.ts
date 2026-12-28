interface Point {
  x: number;
  y: number;
}
interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Room for the five marks down the right side. */
const MARKS = 66;
const LEFT_EDGE = 14;
/** How far from the picture a glint waits, and how near it may come by itself. */
const CLEAR = 26;
const NEAR = 14;
/** Room for a finger. */
export const FINGER = 44;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const nearest = (ways: Point[], to: Point) =>
  ways.reduce((best, way) => (distance(way, to) < distance(best, to) ? way : best));

const inView = (at: Point, width: number) => at.x >= LEFT_EDGE && at.x <= width - MARKS && at.y >= CLEAR;
const covered = (at: Point, picture: Box) =>
  at.x > picture.left - NEAR && at.x < picture.right + NEAR && at.y > picture.top - NEAR && at.y < picture.bottom + NEAR;

/**
 * Where a story's glint goes, in the section's own pixels. On a phone the picture covers much of the scene,
 * so a glint that would be behind it, or out of view, waits at the nearest place a finger can reach.
 */
export function besidePicture(at: Point, picture: Box, width: number): Point {
  const x = Math.min(width - MARKS, Math.max(LEFT_EDGE, at.x));
  const here = { x, y: at.y };
  if (!covered(here, picture)) return here;
  const beyond = { x: picture.right + CLEAR, y: at.y };
  return nearest(
    [
      { x: Math.max(LEFT_EDGE, picture.left - CLEAR), y: at.y },
      { x, y: picture.top - CLEAR },
      ...(inView(beyond, width) ? [beyond] : []),
    ],
    here,
  );
}

/** Places every glint in a scene, a finger's width apart. The one with the least room to move goes first. */
export function placeGlints(glints: Point[], picture: Box, width: number): Point[] {
  const placed = new Map<number, Point>();
  const wanted = glints.map((at, i) => ({ i, at: besidePicture(at, picture, width) }));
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
      .filter((way) => inView(way, width) && !covered(way, picture) && !crowds(way));
    placed.set(i, crowds(at) && ways.length ? nearest(ways, at) : at);
  }
  return glints.map((_, i) => placed.get(i)!);
}
