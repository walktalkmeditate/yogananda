import type { LatLon } from "@yogananda/core";
import { Matrix4, Vector3 } from "three";

/** The earth is a ball of radius 1 around 0, 0, 0. This point of India is on top of it, with north away from us and east on the right. */
const MIDDLE: LatLon = [22.5, 80];
const EARTH_KM = 6371;
const DEGREE = Math.PI / 180;

export interface Window {
  wide: number;
  high: number;
}

/** Where someone looks from. */
export interface View {
  /** The place below them, and how high they are over it. */
  lat: number;
  lon: number;
  up: number;
  /** How far from straight down they look, and which way from north, in degrees. */
  pitch: number;
  heading: number;
  /** Where the middle of what they look at is put in the window, from -1 to 1. */
  across: number;
  above: number;
}

/** A place on the earth, or over it. */
export function onEarth([lat, lon]: LatLon, up = 0): Vector3 {
  const [a, b, along] = [MIDDLE[0] * DEGREE, lat * DEGREE, (lon - MIDDLE[1]) * DEGREE];
  const [east, high, north] = [Math.cos(b) * Math.sin(along), Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(along), Math.cos(a) * Math.sin(b) - Math.sin(a) * Math.cos(b) * Math.cos(along)];
  return new Vector3(east, high, -north).multiplyScalar(1 + up);
}

/** How far apart two places are, with the earth's radius as 1. */
export const apart = (a: LatLon, b: LatLon): number => onEarth(a).angleTo(onEarth(b));

/** An upright window sees further up and down than one that lies on its side. */
const FIELD = { upright: 46, wide: 34 };
export const isUpright = ({ wide, high }: Window): boolean => wide < high;
const halfField = (window: Window): number => Math.tan(((isUpright(window) ? FIELD.upright : FIELD.wide) / 2) * DEGREE);

export interface Camera {
  at: Vector3;
  /** Which way is up, north and east below the camera. */
  up: Vector3;
  north: Vector3;
  east: Vector3;
  /** From the earth to the camera, and from there to the window. */
  seen: Matrix4;
  shown: Matrix4;
}

const [NEAR, FAR] = [0.01, 40];

export function cameraOf({ lat, lon, up, pitch, heading, across, above }: View, window: Window): Camera {
  const at = onEarth([lat, lon], up);
  const straightUp = at.clone().normalize();
  const north = onEarth([lat + 0.01, lon]).sub(onEarth([lat - 0.01, lon])).normalize();
  const east = north.clone().cross(straightUp);
  const ahead = north.clone().multiplyScalar(Math.cos(heading * DEGREE)).addScaledVector(east, Math.sin(heading * DEGREE));
  const [down, away] = [Math.cos(pitch * DEGREE), Math.sin(pitch * DEGREE)];
  const forward = straightUp.clone().multiplyScalar(-down).addScaledVector(ahead, away);
  const top = straightUp.clone().multiplyScalar(away).addScaledVector(ahead, down);
  const right = forward.clone().cross(top);
  const seen = new Matrix4().makeBasis(right, top, forward.clone().negate()).setPosition(at).invert();
  const [tall, broad] = [1 / halfField(window), window.high / window.wide / halfField(window)];
  const shown = new Matrix4().set(broad, 0, -across, 0, 0, tall, -above, 0, 0, 0, -(FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR), 0, 0, -1, 0);
  return { at, up: straightUp, north, east, seen, shown };
}

/** Where something is in the window, from -1 to 1 each way. */
export const seenAt = (point: Vector3, { seen, shown }: Camera): Vector3 => point.clone().applyMatrix4(seen).applyMatrix4(shown);

/** The furthest that is seen of the earth in a direction, counted in degrees from north. */
export function limbToward({ at, up, north, east }: Camera, direction: number): Vector3 {
  const near = 1 / at.length();
  const away = north.clone().multiplyScalar(Math.cos(direction * DEGREE)).addScaledVector(east, Math.sin(direction * DEGREE));
  return up.clone().multiplyScalar(near).addScaledVector(away, Math.sqrt(1 - near * near));
}

/** The angle between straight down and the edge of the earth, in degrees. */
const downToLimb = (up: number): number => Math.asin(1 / (1 + up)) / DEGREE;

/** The number between two others at which `isEnough` begins to be true. */
function least(low: number, high: number, isEnough: (one: number) => boolean): number {
  let [no, yes] = [low, high];
  for (let i = 0; i < 40; i++) {
    const middle = (no + yes) / 2;
    if (isEnough(middle)) yes = middle;
    else no = middle;
  }
  return yes;
}

/** What has to be in the window: the cape in the south, and the edges in the west and the east. */
const [CAPE, WEST, EAST]: [LatLon, LatLon, LatLon] = [[8.08, 77.55], [24, 68.2], [27.5, 95.5]];
/**
 * How India lies in a window, from -1 to 1: where the edge of the earth is, where the cape, and between which sides.
 * The words lie on the sea, below it in an upright window, and on its right in a wide one.
 */
const LIES = {
  upright: { limb: 0.74, cape: -0.28, from: -0.93, to: 0.93 },
  wide: { limb: 0.7, cape: -0.86, from: -0.86, to: 0.3 },
};

/** All of India, with the snows along the top and a strip of sky over them. */
export function viewOver(window: Window): View {
  const { limb, cape, from, to } = isUpright(window) ? LIES.upright : LIES.wide;
  const across = (from + to) / 2;
  const viewAt = (up: number): View => {
    const pitch = downToLimb(up) - Math.atan(limb * halfField(window)) / DEGREE;
    const view = { lat: 0, lon: 81, up, pitch, heading: 0, across, above: 0 };
    /* The further south one is, the higher the cape is seen. */
    const south = least(-30, 30, (less) => seenAt(onEarth(CAPE), cameraOf({ ...view, lat: -less }, window)).y > cape);
    return { ...view, lat: -south };
  };
  const up = least(0.5, 4, (one) => {
    const camera = cameraOf(viewAt(one), window);
    return seenAt(onEarth(WEST), camera).x > from && seenAt(onEarth(EAST), camera).x < to;
  });
  return viewAt(up);
}

/** Where a place is put in the window when its own words are open. */
const HOLDS = { upright: { across: 0, above: 0.36 }, wide: { across: -0.3, above: 0.02 } };
const LEANS = 34;
/** How far down the view comes: to about so many times the way to the nearest lamp, but never nearer or further than this. */
const [COMES, NEAREST, FURTHEST] = [14, 270 / EARTH_KM, 1500 / EARTH_KM];

/** Down over one place. `nearest` is how far it is to the next lamp, with the earth's radius as 1. */
export function viewOf([lat, lon]: LatLon, nearest: number, window: Window): View {
  const up = Math.min(FURTHEST, Math.max(NEAREST, nearest * COMES));
  /* How far over the ground one looks ahead from this high, leaning this much. */
  const ahead = Math.asin((1 + up) * Math.sin(LEANS * DEGREE)) / DEGREE - LEANS;
  return { lat: lat - ahead, lon, up, pitch: LEANS, heading: 0, ...(isUpright(window) ? HOLDS.upright : HOLDS.wide) };
}

/** Over the snows, toward somewhere that lies behind the edge of the earth. */
export function viewBeyond(direction: number, window: Window): View {
  const up = 0.12;
  const { across, above } = isUpright(window) ? HOLDS.upright : HOLDS.wide;
  return { lat: 24, lon: 80, up, pitch: downToLimb(up) + 1.5, heading: direction, across, above: above * 0.6 };
}

/** Part of the way from one view to another. Each step down is as large a share of the height as the one before. */
export function viewBetween(from: View, to: View, along: number): View {
  const mix = (a: number, b: number): number => a + (b - a) * along;
  return {
    lat: mix(from.lat, to.lat),
    lon: mix(from.lon, to.lon),
    up: from.up * (to.up / from.up) ** along,
    pitch: mix(from.pitch, to.pitch),
    heading: mix(from.heading, to.heading),
    across: mix(from.across, to.across),
    above: mix(from.above, to.above),
  };
}
