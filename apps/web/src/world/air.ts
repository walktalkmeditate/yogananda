import { lightAt, moonPhase } from "@yogananda/core";
import { Color, Vector3, Vector4 } from "three";

/** How many fires can light things at once. */
export const FIRES = 9;

type Rgb = [number, number, number];
interface Hour {
  /** Height of the sun, -1 at midnight to 1 at midday. */
  sun: number;
  zenith: Rgb;
  horizon: Rgb;
  sunlight: Rgb;
  glow: Rgb;
}

/** The colors of the sky as the sun climbs, in linear light. */
const SKY: Hour[] = [
  { sun: -1, zenith: [0.0035, 0.0065, 0.02], horizon: [0.011, 0.016, 0.034], sunlight: [0, 0, 0], glow: [0, 0, 0] },
  { sun: -0.4, zenith: [0.006, 0.011, 0.034], horizon: [0.024, 0.026, 0.046], sunlight: [0, 0, 0], glow: [0.02, 0.008, 0.002] },
  { sun: -0.14, zenith: [0.018, 0.034, 0.1], horizon: [0.16, 0.1, 0.13], sunlight: [0.02, 0.016, 0.02], glow: [0.42, 0.13, 0.03] },
  { sun: 0.02, zenith: [0.05, 0.085, 0.2], horizon: [0.3, 0.2, 0.18], sunlight: [1.5, 0.66, 0.24], glow: [1.25, 0.5, 0.13] },
  { sun: 0.22, zenith: [0.09, 0.18, 0.42], horizon: [0.42, 0.37, 0.35], sunlight: [2, 1.32, 0.74], glow: [0.7, 0.4, 0.17] },
  { sun: 0.5, zenith: [0.075, 0.2, 0.52], horizon: [0.36, 0.45, 0.56], sunlight: [2.1, 1.8, 1.4], glow: [0.24, 0.2, 0.14] },
  { sun: 1, zenith: [0.06, 0.18, 0.52], horizon: [0.34, 0.48, 0.64], sunlight: [2.2, 2.02, 1.74], glow: [0.16, 0.15, 0.13] },
];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (from: Rgb, to: Rgb, t: number): Rgb => [mix(from[0], to[0], t), mix(from[1], to[1], t), mix(from[2], to[2], t)];
export const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function skyWith(sun: number): Hour {
  const next = Math.max(1, SKY.findIndex((one) => one.sun >= sun));
  const [before, after] = [SKY[next - 1]!, SKY[next]!];
  const t = (sun - before.sun) / (after.sun - before.sun);
  return {
    sun,
    zenith: between(before.zenith, after.zenith, t),
    horizon: between(before.horizon, after.horizon, t),
    sunlight: between(before.sunlight, after.sunlight, t),
    glow: between(before.glow, after.glow, t),
  };
}

/** Which way a place looks: where the sun comes up and goes down as seen there, in turns to the right of straight ahead. */
export interface Facing {
  rises: number;
  sets: number;
}

/** What a place's air is like. */
export interface Weather {
  cloud: number;
  /** How thick the air is over a distance, how thick the mist on the ground is by night and dawn, and how high that reaches. */
  fog: [air: number, mist: number, high: number];
  ground: number;
  /** How much more of the stars is seen here than elsewhere, 0 to 1. */
  starry?: number;
}

/** Everything the parts of a place have in common. Each value is one object, which every material holds. */
export const air = {
  uTime: { value: 0 },
  uColor: { value: 0 },
  uDay: { value: 1 },
  uStars: { value: 0 },
  uStarry: { value: 0 },
  uLow: { value: 0 },
  uLamps: { value: 1 },
  uCalm: { value: 0 },
  uSun: { value: new Vector3(0, 0, -1) },
  uSunlight: { value: new Color() },
  uGlow: { value: new Color() },
  uZenith: { value: new Color() },
  uHorizon: { value: new Color() },
  uMoon: { value: new Vector4(0.3, 0.5, -1, 0.5) },
  uMoonSize: { value: 0.021 },
  uMoonlight: { value: 0 },
  uCloud: { value: 0.4 },
  /** How far the whole sky has clouded over, so that no sun, moon or star is seen. */
  uCovered: { value: 0 },
  uFog: { value: new Vector3(0.002, 0.01, 1) },
  uGround: { value: 0 },
  uFires: { value: Array.from({ length: FIRES }, () => new Vector4()) },
  uReach: { value: Array.from({ length: FIRES }, () => 1) },
  /** Half the height of the drawing in its own points, which is what a point's size goes by. */
  uHalfHigh: { value: 450 },
  /** How far a land is out of the dark, for what shines by itself. */
  uSeen: { value: 1 },
  uMirror: { value: 0 },
  uWaterline: { value: -1000 },
};

const TURN = 2 * Math.PI;
/** How high the sun stands at midday, in radians. */
const HIGHEST = 0.95;

const aim = (vector: Vector3, turned: number, high: number) => {
  vector.x = Math.sin(turned * TURN) * Math.cos(high);
  vector.y = Math.sin(high);
  vector.z = -Math.cos(turned * TURN) * Math.cos(high);
};

/** Sets the sky for an hour of the visitor's day. */
export function setHour(hour: number, { rises, sets }: Facing, weather: Weather, moon: [x: number, y: number, z: number], phase = moonPhase(new Date())): void {
  const light = lightAt(hour);
  const { zenith, horizon, sunlight, glow } = skyWith(light.sun);
  air.uDay.value = light.day;
  air.uStars.value = light.stars;
  air.uLamps.value = light.lamps;
  air.uLow.value = 1 - smooth(0.02, 0.5, Math.abs(light.sun));
  air.uZenith.value.fromArray(zenith);
  air.uHorizon.value.fromArray(horizon);
  air.uSunlight.value.fromArray(sunlight);
  air.uGlow.value.fromArray(glow);
  const through = smooth(4, 20, hour);
  aim(air.uSun.value, mix(rises, sets, through), light.sun * HIGHEST);
  air.uMoon.value.set(...moon, phase);
  air.uMoonlight.value = light.stars * Math.sin(Math.PI * phase);
  air.uCloud.value = weather.cloud;
  air.uCovered.value = 0;
  const [thin, mist, high] = weather.fog;
  air.uFog.value.set(thin, mist * (0.25 + 0.75 * light.mist), high);
  air.uGround.value = weather.ground;
  air.uStarry.value = weather.starry ?? 0;
}

/** Draws the sky over: the light goes gray and low, and the sun, the moon and the stars go behind it. */
export function cloudOver(clouds: number): void {
  air.uCloud.value = mix(air.uCloud.value, 0.94, clouds);
  air.uCovered.value = clouds;
  for (const { value } of [air.uZenith, air.uHorizon]) {
    const gray = 0.3 * value.r + 0.5 * value.g + 0.2 * value.b;
    value.lerp(COVERED.setRGB(gray * 0.92, gray * 0.98, gray * 1.06), 0.75 * clouds).multiplyScalar(1 - 0.42 * clouds);
  }
  air.uSunlight.value.multiplyScalar(1 - 0.86 * clouds);
  air.uGlow.value.multiplyScalar(1 - 0.8 * clouds);
  air.uMoonlight.value *= 1 - 0.8 * clouds;
  air.uStars.value *= 1 - 0.9 * clouds;
}
const COVERED = new Color();
