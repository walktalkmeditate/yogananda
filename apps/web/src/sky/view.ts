import { LENS, YEAR } from "./worlds.ts";

/** Where the sky lies in the window: its middle, half of what is narrower, and how far the eye is from a year, or from whoever sits, when all of it is seen. */
export interface View {
  wide: number;
  high: number;
  x: number;
  y: number;
  half: number;
  home: number;
  seated: number;
}

/** From where it is looked at: how far it has been turned by a hand, in radians, and how far away the eye is. */
export interface Eye {
  yaw: number;
  pitch: number;
  away: number;
}

export type Spot = [x: number, y: number, z: number];

/** A window lower than this has less room for words. */
const LOW_PX = 500;
/** How much higher than the heart the head is, with the light around it. */
const HEAD = 1.25;
const TURN = 2 * Math.PI;
/** An eye that is in the plane of a disc sees none of it. */
const NO_WAY = 1e-6;

/** A page that is opened out of sight may have no size at first. */
export function layOut(innerWide: number, innerHigh: number): View {
  const [wide, high] = [Math.max(1, innerWide), Math.max(1, innerHigh)];
  const isLow = high < LOW_PX;
  const [y, half] = [high * (isLow ? 0.42 : 0.455), Math.min(wide, high) / 2];
  /* The part of it that is leaned toward the eye looks larger. */
  const edge = Math.min(wide * 0.455, isLow ? high * 0.36 : y * 0.92);
  const unit = Math.min(y / HEAD, wide * 0.36, high * (isLow ? 0.29 : 0.34));
  return { wide, high, x: wide / 2, y, half, home: (LENS * half) / edge, seated: (LENS * half) / unit };
}
/** How far the eye is from the year, when it sees whoever holds it. */
export const seatedFrom = ({ seated }: View): number => seated / YEAR;

/** How the sky is turned, one column after another, as the graphics card has it. */
export function turnedAs({ yaw, pitch }: Pick<Eye, "yaw" | "pitch">): number[] {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  return [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy];
}

/** Where in the window a place is seen, in pixels, and how far it is from the eye. */
export function seen({ x, y, half }: View, eye: Eye, [a, b, c]: Spot): { x: number; y: number; deep: number } {
  const m = turnedAs(eye);
  const along = (row: number): number => m[row]! * a + m[3 + row]! * b + m[6 + row]! * c;
  const deep = eye.away - along(2);
  return { x: x + ((LENS * along(0)) / deep) * half, y: y - ((LENS * along(1)) / deep) * half, deep };
}

/** Which place of a year's disc is seen there, if any. */
export function onDisc({ x, y, half }: View, eye: Eye, atX: number, atY: number): [x: number, y: number] | undefined {
  const m = turnedAs(eye);
  const way = [(atX - x) / half / LENS, (y - atY) / half / LENS, -1] as const;
  /* Turned back, which is the same as its rows and columns exchanged. */
  const back = ([a, b, c]: readonly [number, number, number]): Spot => [0, 3, 6].map((i) => m[i]! * a + m[i + 1]! * b + m[i + 2]! * c) as Spot;
  const [from, to] = [back([0, 0, eye.away]), back(way)];
  const far = -from[2] / to[2];
  if (!(far > NO_WAY && Number.isFinite(far))) return undefined;
  return [from[0] + to[0] * far, from[1] + to[1] * far];
}

/** The same as `reachOf` and `turnedAt` have it: 0 is the middle and 1 the edge, and a turn goes round from the top. `turned` is how far the sky has gone round by itself. */
export function placeIn(view: View, eye: Eye, turned: number, atX: number, atY: number): { out: number; turn: number } | undefined {
  const at = onDisc(view, eye, atX, atY);
  if (!at) return undefined;
  const turn = (Math.atan2(at[0], at[1]) - turned) / TURN;
  return { out: Math.hypot(...at), turn: turn - Math.floor(turn) };
}

/** A year beside the one in front, in radii of that one. */
export interface Beside {
  x: number;
  y: number;
  z: number;
  size: number;
  shown: number;
}
const SHOWN = 6;
/** The ones before wind away to one side, and the ones after to the other: how far round each is from the last, how far out the first is, and the next. */
const [WINDS, NEAREST, FURTHER, SMALLER] = [0.85, 4.2, 1.1, 0.72];
function standing(away: number): Beside {
  if (away === 0) return { x: 0, y: 0, z: 0, size: 1, shown: 1 };
  const nth = Math.abs(away);
  const [turn, out] = [(away < 0 ? 2.6 : -0.55) + WINDS * (nth - 1), NEAREST + FURTHER * (nth - 1)];
  return { x: Math.cos(turn) * out, y: Math.sin(turn) * out * 0.8, z: 2.2 * Math.sin(away * 1.9), size: SMALLER, shown: nth <= SHOWN ? 1 : 0 };
}
/** Where the year stands that is so many years from the one in front. Between two whole numbers it is on its way. */
export function besideOf(away: number): Beside {
  const [here, next, along] = [standing(Math.floor(away)), standing(Math.ceil(away)), away - Math.floor(away)];
  const mix = (part: keyof Beside): number => here[part] + (next[part] - here[part]) * along;
  return { x: mix("x"), y: mix("y"), z: mix("z"), size: mix("size"), shown: mix("shown") };
}
