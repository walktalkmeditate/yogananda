/** Where the visitor's eye is: across and up from the middle of the window, and how far in front of it, in window heights. */
export interface Eye {
  x: number;
  y: number;
  far: number;
}

export interface Frustum {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** A part of the plane at depth 0, the window's own unless the view is moving. */
export type Frame = Frustum;

export const wholeWindow = (wide: number): Frame => ({ left: -wide / 2, right: wide / 2, top: 0.5, bottom: -0.5 });

/**
 * The view through a window by an eye that needn't be in front of its middle. The window itself, at depth 0, stays
 * exactly where it is however the eye moves, and what is behind it shifts, as it does through a real one.
 * So whatever stands at depth 0 lies under the part of the page it was measured from.
 */
export function throughWindow({ x, y, far }: Eye, { left, right, top, bottom }: Frame, near: number): Frustum {
  const scale = near / far;
  return { left: (left - x) * scale, right: (right - x) * scale, top: (top - y) * scale, bottom: (bottom - y) * scale };
}

/** The place at some depth behind (less than 0) or before the window that is seen at this point of it. */
export function seenAt(point: { x: number; y: number }, depth: number, eye: Eye): { x: number; y: number } {
  const reach = (eye.far - depth) / eye.far;
  return { x: eye.x + (point.x - eye.x) * reach, y: eye.y + (point.y - eye.y) * reach };
}

/** Where in the window a place is seen. The other way around from `seenAt`. */
export function seenFrom(place: { x: number; y: number; z: number }, eye: Eye): { x: number; y: number } {
  const reach = eye.far / (eye.far - place.z);
  return { x: eye.x + (place.x - eye.x) * reach, y: eye.y + (place.y - eye.y) * reach };
}

/** Where a part of a photograph ends at one side. */
interface End {
  x: number;
  z: number;
  /** Whether it was cut there, because the photograph ended. A boat ends by itself. */
  isCut: boolean;
}
export interface SheetSeen {
  left: End;
  right: End;
}
/** Two sheets that touch may miss each other by so much, in numbers. */
const TOUCH = 0.01;

/** How far to one side a place is seen by an eye in front of the middle. */
export const seenAcross = ({ x, z }: { x: number; z: number }, far: number): number => (x * far) / (far - z);

/** How far to the left and to the right of its middle the eye can go, until a photograph ends in sight that now goes past the sides of a window this wide. */
export function withinSheets(sheets: SheetSeen[], wide: number, far: number): [left: number, right: number] {
  const seen = (end: End): number => seenAcross(end, far);
  const layers: SheetSeen[] = [];
  for (const sheet of [...sheets].sort((a, b) => seen(a.left) - seen(b.left))) {
    /* One that goes on where another ends is its neighbor. One that lies within its sides is another layer. */
    const beside = layers.find(({ left, right }) => seen(left) < seen(sheet.left) && seen(right) >= seen(sheet.left) - TOUCH && seen(right) < seen(sheet.right));
    if (beside) beside.right = sheet.right;
    else layers.push({ ...sheet });
  }
  /* This end is seen at the side of the window by an eye that is here. */
  const until = ({ x, z }: End, side: number): number => {
    const reach = (far - z) / far;
    return (side * reach - x) / (reach - 1);
  };
  const half = wide / 2;
  const [lefts, rights] = [layers.map(({ left }) => left), layers.map(({ right }) => right)];
  return [
    Math.max(-Infinity, ...rights.filter((end) => end.isCut && seen(end) >= half).map((end) => until(end, half))),
    Math.min(Infinity, ...lefts.filter((end) => end.isCut && seen(end) <= -half).map((end) => until(end, -half))),
  ];
}

/** How the window's own plane is drawn while the view moves: a point `p` of it is seen at `p * scale + (x, y)`. */
export interface Drift {
  scale: number;
  x: number;
  y: number;
}

export const AT_REST: Drift = { scale: 1, x: 0, y: 0 };

/** The part of the plane at depth 0 that fills the window, and where the eye has gone, while the view moves. */
export function drifted(eye: Eye, wide: number, { scale, x, y }: Drift): { eye: Eye; frame: Frame } {
  const back = (value: number, by: number) => (value - by) / scale;
  return {
    eye: { x: back(eye.x, x), y: back(eye.y, y), far: eye.far / scale },
    frame: { left: back(-wide / 2, x), right: back(wide / 2, x), top: back(0.5, y), bottom: back(-0.5, y) },
  };
}

/** The view from so near a place that only this much of the height around it is seen, in window heights, with the place itself in the middle. */
export function nearTo(place: { x: number; y: number; z: number }, tall: number, { x, y, far }: Eye): Drift {
  const scale = far / (place.z + far * tall);
  const deep = place.z / far;
  return { scale, x: -(place.x - x * deep) * scale, y: -(place.y - y * deep) * scale };
}

/** How the view lies on its way there, 0 to 1. It grows evenly, and heads for the same spot all the way. */
export function partWay({ scale, x, y }: Drift, along: number): Drift {
  if (along <= 0) return AT_REST;
  if (along >= 1) return { scale, x, y };
  const now = scale ** along;
  const share = Math.abs(scale - 1) < 1e-6 ? along : (now - 1) / (scale - 1);
  return { scale: now, x: x * share, y: y * share };
}

/** Where in the window a place is seen while the view has gone somewhere. */
export function seenWhile(place: { x: number; y: number; z: number }, eye: Eye, wide: number, drift: Drift): { x: number; y: number } {
  const at = seenFrom(place, drifted(eye, wide, drift).eye);
  return { x: at.x * drift.scale + drift.x, y: at.y * drift.scale + drift.y };
}

/** The other way around: what is seen here while the view has gone somewhere, if it is this deep, and where that is seen when the view is at rest. */
export function seenAtRest(at: { x: number; y: number }, depth: number, eye: Eye, wide: number, drift: Drift): { x: number; y: number } {
  const plane = { x: (at.x - drift.x) / drift.scale, y: (at.y - drift.y) / drift.scale };
  return seenFrom({ ...seenAt(plane, depth, drifted(eye, wide, drift).eye), z: depth }, eye);
}

interface Middle {
  x: number;
  y: number;
  wide: number;
}

/**
 * The way from an altar where a picture is small to the one where it is large. Both views drift so that the picture lies
 * in the same place in each, all the way. `along` runs from 0 at the first to 1 at the second.
 */
export function between(from: Middle, to: Middle, along: number): { first: Drift; second: Drift } {
  const grown = to.wide / from.wide;
  const scale = grown ** along;
  const share = Math.abs(grown - 1) < 1e-6 ? along : (scale - 1) / (grown - 1);
  const at = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share };
  const shrunk = scale / grown;
  return {
    first: { scale, x: at.x - from.x * scale, y: at.y - from.y * scale },
    second: { scale: shrunk, x: at.x - to.x * shrunk, y: at.y - to.y * shrunk },
  };
}

/** Where the moon is seen in a window, as shares of its width from the left and of its height from the top, on a wide window and on an upright one. */
export interface MoonSeen {
  wide: [across: number, down: number];
  upright: [across: number, down: number];
}

/** Which way the moon is from the eye. */
export function towardMoon(seen: MoonSeen, wide: number, { x, y, far }: Eye): [x: number, y: number, z: number] {
  const [across, down] = wide < 0.8 ? seen.upright : seen.wide;
  const toward = [(across - 0.5) * wide - x, 0.5 - down - y, -far] as const;
  const long = Math.hypot(...toward);
  return [toward[0] / long, toward[1] / long, toward[2] / long];
}
