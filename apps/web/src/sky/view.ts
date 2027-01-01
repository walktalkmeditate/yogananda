/** Where the sky lies in the window: its middle and how far its edge is from there, in pixels. */
export interface View {
  x: number;
  y: number;
  edge: number;
}

/** A place in the sky as `reachOf` and `turnedAt` have it: 0 is the middle and 1 the edge, and a turn goes round from the top. */
export interface Place {
  out: number;
  turn: number;
}

/** How a hand has turned it, and how far it has gone round by itself, in radians. */
export interface Turned {
  spin: number;
  lean: number;
  turned: number;
}

/** How a year lies beside the one in front, in radii of that one. */
export interface Pose {
  x: number;
  y: number;
  size: number;
  turn: number;
  /** How much of its height is seen. */
  flat: number;
  shown: number;
}

const WHOLE = 2 * Math.PI;
const TOP = -WHOLE / 4;

export function layOut(wide: number, high: number): View {
  const isWide = wide > high;
  return { x: wide / 2, y: high * (isWide ? 0.42 : 0.4), edge: Math.min(wide * 0.46, high * (isWide ? 0.36 : 0.33)) };
}

/** The two years before the one in front, and the two after it. */
const BESIDE = {
  wide: new Map([[-1, [-1.72, -0.5, 0.25, 0.5]], [-2, [1.72, -0.66, 0.2, -0.7]], [1, [1.9, 0.74, 0.23, 0.8]], [2, [-1.98, 0.72, 0.17, -0.35]]]),
  upright: new Map([[-1, [-0.66, -1.3, 0.2, 0.5]], [-2, [0.74, -1.36, 0.15, -0.7]], [1, [0.9, 1.14, 0.16, 0.8]], [2, [-0.86, 1.2, 0.13, -0.35]]]),
};
const FLAT = 0.46;

const mix = (from: number, to: number, how: number): number => from + (to - from) * how;

function standing(away: number, isWide: boolean): Pose {
  if (away === 0) return { x: 0, y: 0, size: 1, turn: 0, flat: 1, shown: 1 };
  const beside = BESIDE[isWide ? "wide" : "upright"];
  const [x, y, size, turn] = beside.get(away) ?? beside.get(Math.sign(away) * 2)!;
  return { x: x!, y: y!, size: size!, turn: turn!, flat: FLAT, shown: beside.has(away) ? 1 : 0 };
}

/** How the year stands that is so many years from the one in front. Between two whole numbers it is on its way. */
export function poseOf(away: number, isWide: boolean): Pose {
  const [here, next] = [standing(Math.floor(away), isWide), standing(Math.ceil(away), isWide)];
  const way = away - Math.floor(away);
  return Object.fromEntries((Object.keys(here) as (keyof Pose)[]).map((part) => [part, mix(here[part], next[part], way)])) as unknown as Pose;
}

export function touched({ x, y, edge }: View, { spin, lean, turned }: Turned, { out, turn }: Place): { x: number; y: number } {
  const round = turn * WHOLE + TOP + turned;
  const [u, v] = [Math.cos(round) * out * edge, Math.sin(round) * out * edge * Math.cos(lean)];
  return { x: x + u * Math.cos(spin) - v * Math.sin(spin), y: y + u * Math.sin(spin) + v * Math.cos(spin) };
}

export function placeIn({ x, y, edge }: View, { spin, lean, turned }: Turned, atX: number, atY: number): Place {
  const [right, down] = [atX - x, atY - y];
  const u = right * Math.cos(spin) + down * Math.sin(spin);
  const v = (down * Math.cos(spin) - right * Math.sin(spin)) / Math.cos(lean);
  const turn = (Math.atan2(v, u) - turned - TOP) / WHOLE;
  return { out: Math.hypot(u, v) / edge, turn: turn - Math.floor(turn) };
}
