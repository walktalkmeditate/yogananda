import { Group, type Texture, Vector2 } from "three";
import deep from "../../lands/deep.json";
import sheets from "../../lands/sheets.json";
import { fetched } from "../texture.ts";
import { flock } from "./animals.ts";
import type { Facing } from "../air.ts";
import type { Land } from "./land.ts";
import { mist } from "./mist.ts";
import { NightLights } from "./night-lights.ts";
import { acrossWindow, Placed, Sheet, together } from "./photograph.ts";

const files = import.meta.glob<string>("../../lands/room-*.webp", { eager: true, query: "?url", import: "default" });
/** The photograph, and where its water and leaves are. */
export const filesOf = (name: PhotographName): [sheet: string, parts: string] => [files[`../../lands/room-${name}.webp`]!, files[`../../lands/room-${name}-parts.webp`]!];

type Bank = [row: number, tall: number, thick: number];
/** How one of the photographs is seen from the listening room. Rows and columns are its own, at 1500 wide. */
interface Seen {
  horizon: number;
  /** The column a narrow window looks at. */
  middle: number;
  /** How high in the window its lower edge ends, and how high its horizon may be at most. Under its edge it is dark, behind the words. */
  foot?: number;
  highest?: number;
  /** In window heights, how far off the farthest thing is, when the nearest is six window heights away. */
  far?: number;
  mists?: Bank[];
  birds?: boolean;
  facing?: Facing;
  /** Whether a tree goes on past its upper edge, which then has to be out of sight. */
  isUnderTree?: boolean;
  /** Where the moon is clear of what stands there, from the left and from the top of a wide window. */
  moon?: [across: number, down: number];
}

/** tools/lands/README.md says whose photographs these are. */
const SEEN = {
  street: { horizon: 735, middle: 640, moon: [0.88, 0.07] },
  village: { horizon: 700, middle: 600, far: 40, mists: [[600, 0.3, 0.2]], isUnderTree: true, moon: [0.62, 0.1] },
  ships: { horizon: 706, middle: 830, birds: true, mists: [[700, 0.12, 0.3]] },
  agra: { horizon: 420, middle: 790, highest: 0.1, birds: true, mists: [[470, 0.14, 0.4]] },
  south: { horizon: 985, middle: 720, foot: -0.66, far: 24, moon: [0.95, 0.09] },
  bombay: { horizon: 312, middle: 820, far: 140, birds: true },
  boston: { horizon: 800, middle: 800, far: 40, mists: [[850, 0.1, 0.3]], moon: [0.62, 0.1] },
  california: { horizon: 640, middle: 640, foot: -0.4, far: 70, isUnderTree: true, moon: [0.965, 0.2] },
  bavaria: { horizon: 480, middle: 900, highest: 0.1, far: 110, birds: true, mists: [[600, 0.13, 0.42]], moon: [0.9, 0.09] },
  london: { horizon: 700, middle: 1060, birds: true, mists: [[705, 0.12, 0.42]], moon: [0.7, 0.12] },
  egypt: { horizon: 490, middle: 640, highest: 0.12, birds: true },
  jerusalem: { horizon: 395, middle: 620, highest: 0.12, far: 120, birds: true, isUnderTree: true, moon: [0.86, 0.27] },
  srinagar: { horizon: 745, middle: 700, far: 60, mists: [[760, 0.12, 0.3]], moon: [0.68, 0.11] },
  lahore: { horizon: 545, middle: 900, far: 100, birds: true, mists: [[590, 0.12, 0.34]] },
  deodars: { horizon: 600, middle: 1000, highest: -0.05, far: 130 },
} satisfies Record<keyof typeof deep, Seen>;
export type PhotographName = keyof typeof SEEN;
export const PHOTOGRAPHS = Object.keys(SEEN) as PhotographName[];

const FACING: Facing = { rises: 0.07, sets: -0.08 };
/** How nearness was measured: points across and down, from 0 for the farthest to 255. */
const [ACROSS, DOWN] = [33, 25];
const NEAREST = 6;
/** The rows below its edge over which it goes dark, as the photograph upside down. */
const UNDER = 420;
const NARROW = { foot: -0.2, scale: 1040 };

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** How far off everything in a photograph is, from the coarse grid that was measured. */
function depthOf(name: PhotographName, far: number): (column: number, row: number) => number {
  const near = Uint8Array.from(atob(deep[name].near), (letter) => letter.charCodeAt(0));
  const [left, top, right, bottom] = sheets[`room-${name}`].box as [number, number, number, number];
  const at = (i: number, j: number): number => near[j * ACROSS + i]! / 255;
  return (column, row) => {
    const x = Math.min(1, Math.max(0, (column - left) / (right - left))) * (ACROSS - 1);
    const y = Math.min(1, Math.max(0, (row - top) / (bottom - top))) * (DOWN - 1);
    const [i, j] = [Math.min(ACROSS - 2, Math.floor(x)), Math.min(DOWN - 2, Math.floor(y))];
    const nearness = mix(mix(at(i, j), at(i + 1, j), x - i), mix(at(i, j + 1), at(i + 1, j + 1), x - i), y - j);
    return 1 / mix(1 / far, 1 / NEAREST, nearness);
  };
}

/** A photograph of the time as a place of the listening room: its sky, water, leaves and windows are alive, and it holds as still as it did for the camera. */
export async function makePhotoLand(name: PhotographName): Promise<Land> {
  const { horizon, middle, foot = -0.42, highest = 0.2, far: farthest = 90, mists = [], birds: hasBirds = false, facing = FACING, isUnderTree = false, moon }: Seen = SEEN[name];
  const [left, top, right, bottom] = sheets[`room-${name}`].box as [number, number, number, number];
  const away = depthOf(name, farthest);
  const [seen, parts] = await Promise.all(filesOf(name).map(fetched)) as [Texture, Texture];
  const rows = { value: new Vector2(horizon, bottom) };
  const how = {
    away,
    order: 1,
    /* What differs between the photographs is given as values, so that one shader does for all of them, and none has to be made while someone listens. */
    also: "uniform sampler2D uParts;\nuniform vec2 uRows;\nuniform float uUnder;\nfloat wet;",
    moves: `
  vec2 kinds = pow(texture2D(uParts, vUv).rg, vec2(0.4545));
  wet = kinds.r;
  float wind = kinds.g * (1.0 - 0.8 * uCalm);
  float gust = 0.5 + 0.5 * sin(uTime * 0.31 + vPhoto.x * 0.002);
  uv.x += wind * (0.0010 * sin(uTime * 0.8 + vPhoto.x * 0.008 + vPhoto.y * 0.004) + 0.0012 * gust * (noise(vPhoto * 0.05 + vec2(uTime * 1.3, 0.0)) - 0.5));
  uv.y += wind * 0.0010 * gust * (noise(vPhoto.yx * 0.06 + vec2(uTime * 1.1, 9.0)) - 0.5);
  float down = smoothstep(uRows.x, uRows.y, vPhoto.y);
  uv.y += wet * (0.25 + 2.4 * down) * (sin(vPhoto.x * 0.013 - uTime * 0.7 + vPhoto.y * 0.11) + 0.7 * sin(vPhoto.x * 0.031 + uTime * 1.1 + vPhoto.y * 0.23)) / 1100.0;
  uv.x += wet * (0.2 + 1.6 * down) * sin(vPhoto.y * 0.17 - uTime * 1.3 + 2.0 * noise(vPhoto * 0.01)) / 1500.0;`,
    seen: "if (uUnder > 0.5) seen = vec4(seen.rgb * seen.a, 1.0);",
    /* It is already half dark at its lower edge, and wholly so a little below. */
    surface: `
  vec3 way = normalize(vAt - cameraPosition);
  float glints = pow(noise(vec2(vPhoto.x * 0.3, vPhoto.y * 1.0) + vec2(uTime * 0.6, -uTime * 0.4)) * noise(vec2(vPhoto.x * 0.7, vPhoto.y * 2.1) - uTime * 0.8), 3.0);
  float path = exp(-sq((atan(way.x, -way.z) - atan(uSun.x, -uSun.z)) / 0.2));
  float moonPath = exp(-sq((atan(way.x, -way.z) - atan(uMoon.x, -uMoon.z)) / 0.12));
  glows += wet * (golden(uSunlight + uGlow) * path * (glints * 2.6 + 0.06) * uLow + silver(vec3(0.7, 0.8, 1.0)) * uMoonlight * moonPath * (glints * 3.0 + 0.03) + silver(mix(uHorizon, uZenith, 0.5)) * 0.05);
  float below = smoothstep(uRows.y - ${(UNDER / 2).toFixed(1)}, uRows.y + ${(UNDER / 2).toFixed(1)}, vPhoto.y);
  float shown = mix(1.0 - below, below, uUnder);
  albedo *= shown;
  glows *= shown;`,
  };
  const given = (under: number) => ({ uParts: { value: parts }, uRows: rows, uUnder: { value: under } });
  const steps: [number, number] = [ACROSS - 1, DOWN - 1];
  const photograph = together(
    await Promise.all([
      Sheet.of(`room-${name}`, { ...how, uniforms: given(0), steps }, Promise.resolve(seen)),
      Sheet.of(`room-${name}`, { ...how, uniforms: given(1), steps: [ACROSS - 1, 1], part: [left, bottom - UNDER, right, bottom], flipped: bottom }, Promise.resolve(seen)),
    ]),
  );
  const windows = new NightLights((deep[name].lamps as [number, number][]).map((spot) => ({ from: spot, to: spot, many: 1 })), { away: (column, row) => away(column, row) * 0.99, size: 0.0085 });
  const banks = mists.map(([, , thick], i) => mist({ thick, drifts: i % 2 ? -0.008 : 0.006, order: 2 + i }));
  const birds = hasBirds ? flock(6, { y: 4.6, z: -26, wide: 20, size: 0.3, pace: 0.9 }) : undefined;
  const group = new Group();
  group.add(photograph.group, windows.points, ...banks);
  if (birds) group.add(birds.group);

  return {
    group,
    facing,
    weather: { cloud: 0.32, fog: [0.0009, 0.0026, 1.6], ground: -2 },
    moon: { wide: [0.3, 0.13], upright: [0.24, 0.08] },
    ...(moon && { aside: { wide: moon, upright: [0.2, 0.07] } }),
    fit(wide, far) {
      const upright = wide < 0.8;
      const ends = upright ? Math.min(NARROW.foot, foot + 0.2) : foot;
      const covers = upright ? NARROW.scale : acrossWindow(right - left, wide);
      const scale = isUnderTree ? Math.min(covers, (bottom - top) / (0.54 - ends)) : covers;
      const eye = Math.min(highest, (bottom - horizon) / scale + ends);
      const reach = ((wide + 0.1) / 2) * scale;
      const column = upright ? Math.min(right - reach, Math.max(left + reach, middle)) : (left + right) / 2;
      const placed = new Placed({ eye, far, horizon, scale, column, at: 0 });
      photograph.place(placed);
      windows.place(placed);
      mists.forEach(([row, tall], i) => {
        const off = 0.96 * away(column, row + (tall / 2) * scale);
        const { x, y, z } = placed.at(column, row, off);
        banks[i]!.position.set(x, y, z);
        banks[i]!.scale.set((Math.max(wide, 1) + 0.5) * (off / far), tall * (off / far), 1);
      });
      return eye;
    },
    step({ time, day }) {
      birds?.step(time, day > 0.3);
    },
    letGo() {
      seen.dispose();
      parts.dispose();
    },
  };
}
