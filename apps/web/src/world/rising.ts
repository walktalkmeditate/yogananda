import { across, type Pane } from "./layout.ts";

interface At {
  x: number;
  y: number;
}

/** How near the window's edge it may come, and how far over the pictures it passes, in widths of the last one. */
const [EDGE, OVER] = [0.014, 0.3];

/** A smooth way through all of these, by Catmull and Rom. */
function through(points: At[], along: number): At {
  const last = points.length - 1;
  const at = Math.min(last - 1e-9, Math.max(0, along * last));
  const i = Math.floor(at);
  const t = at - i;
  const [before, from, to, after] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(last, i + 2)]!];
  const part = (k: "x" | "y"): number =>
    0.5 * (2 * from[k] + (to[k] - before[k]) * t + (2 * before[k] - 5 * from[k] + 4 * to[k] - after[k]) * t * t + (3 * from[k] - before[k] - 3 * to[k] + after[k]) * t ** 3);
  return { x: part("x"), y: part("y") };
}

/** The way of an ember from the stick that went out up to the star over the altar: beside the pictures and over them, and never before a face. */
export function wayUp(tip: At, star: At, pictures: Pane[], wide: number): (along: number) => At {
  const side = tip.x > 0 ? 1 : -1;
  const outermost = pictures.reduce((one, other) => (Math.max(other.left * side, other.right * side) > Math.max(one.left * side, one.right * side) ? other : one));
  const beside = side * Math.min(wide / 2 - EDGE, Math.max(tip.x * side, outermost.left * side, outermost.right * side));
  const over = Math.max(...pictures.filter(({ left, right }) => (left + right) * side > 0).map(({ top }) => top)) + across(outermost) * OVER;
  const points = [tip, { x: beside, y: tip.y + (over - tip.y) * 0.38 }, { x: beside, y: tip.y + (over - tip.y) * 0.72 }, { x: beside * 0.8, y: Math.min(over, star.y) }, star];
  return (along) => through(points, along);
}
