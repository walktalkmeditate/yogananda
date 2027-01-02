import { type Afloat, Cobra, FOUND, type Point } from "@yogananda/core";
import { Group } from "three";
import type { Burning } from "../fire.ts";
import { Water } from "../water.ts";
import { chance, dolphin, flock, leap, SHY_AFTER_S, surfacing } from "./animals.ts";
import { type Land, type Now, onLevel, type Spot3 } from "./land.ts";
import { NightLights } from "./night-lights.ts";
import { ownStars } from "./own-stars.ts";
import { acrossWindow, besidePicture, grounded, Placed, Sheet, together } from "./photograph.ts";
import { remembered } from "./remembered.ts";
import { makeCobra } from "./snake.ts";
import { onWater } from "../taken.ts";

const WATER = -0.62;
/** The bank stands a little out of the water. */
const SAND = WATER + 0.02;
const HORIZON = 470;
const BANK_AWAY = 45;
const STARS_AT = -58;
/** Where the cobra comes up and how large it is there. On an upright phone it is right of his lamp, on the sand that his picture leaves free. */
const NEST = { column: 1095, row: 925, size: 0.5 };
const nestOnPhone = (wide: number) => ({ column: 900 + 1290 * 0.365 * wide, row: 925, size: 0.38 });
/** The row where the water stops and the sand begins. */
const SHORE = 852;
/** The last row of the sand. */
const SAND_ENDS = 1112;
const MAN = { column: 1358, row: 868 };
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** The row where whatever is seen here stands: the people on their feet, and the ground on itself. */
const footOf = (column: number, row: number): number => {
  if (column > 740 && column < 815 && row < 950) return 950;
  if (column > 1320 && column < 1410 && row < 1058) return 1058;
  return Math.max(row, 796);
};

/** The Hooghly, a branch of the Ganges, around 1890. Sri Yukteswar's ashram was on it, at Serampore. Something in the sand will come up for whoever taps it. */
export async function makeHooghly(): Promise<Land> {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 1.5, steep: 0.03, toward: 0.9 }, deep: "#1f3330", shallow: "#74877a" });
  const afloat = (row: number, column: number) => ({ away: (_: number, __: number, placed: Placed) => placed.onLevel(row, WATER), pivot: [column, row] as [number, number] });
  const [bank, onward, beyond, shore, red, wood, right, ferry] = await Promise.all([
    Sheet.of("hooghly-bank", { away: () => BANK_AWAY, order: 1 }),
    Sheet.of("hooghly-bank", { away: () => BANK_AWAY, mirrored: 25, order: 1 }),
    Sheet.of("hooghly-bank", { away: () => BANK_AWAY, mirrored: 1475, order: 1 }),
    Sheet.of("hooghly-shore", { away: (column, row, placed) => placed.onLevel(footOf(column, row), SAND), steps: [88, 40], order: 4 }),
    Sheet.of("hooghly-red", { ...afloat(772, 330), order: 3 }),
    Sheet.of("hooghly-wood", { ...afloat(744, 850), order: 3 }),
    Sheet.of("hooghly-right", { ...afloat(766, 1370), order: 3 }),
    Sheet.of("hooghly-ferry", { ...afloat(640, 580), order: 2 }),
  ]);
  const boats = [red, wood, right, ferry];
  const photograph = together([bank, onward, beyond, ferry, wood, red, right, shore]);
  const lanterns = new NightLights(
    [{ from: [690, 470], to: [1470, 490], many: 34 }, { from: [1200, 440], to: [1275, 470], many: 5 }, { from: [40, 468], to: [600, 478], many: 16 }],
    { away: () => BANK_AWAY, size: 0.008 },
  );
  const river = dolphin(true);
  const birds = flock(6, { y: 2.6, z: -22, wide: 18, size: 0.26, pace: 1.2 });
  const cobra = new Cobra();
  const { mesh: snake, pose } = makeCobra();
  const stars = ownStars();
  group.add(water.mesh, photograph.group, lanterns.points, river, birds.group, snake, stars.group);
  let placed = new Placed({ eye: 0, far: 1.5, horizon: HORIZON, scale: 1180, column: 0, at: 0 });
  let nestIn = NEST;
  let words: string | undefined;
  let rose = 0;

  /* A line of lamps where the water stops. */
  const onHisNight = remembered(36, (i) => {
    const column = 40 + 40 * i;
    const row = SHORE + 12 * chance(i);
    return { ...placed.at(column, row, placed.onLevel(row, SAND)), size: 0.1 };
  });
  const nest = () => placed.at(nestIn.column, nestIn.row, placed.onLevel(nestIn.row, SAND));

  /** Where in the sky a lamp hangs: where it was let go, or right of his picture, or on a phone anywhere over it. */
  const starAt = ({ where, slot }: Afloat, { wide, eye }: Now): Spot3 => {
    const across = wide < 0.8 ? 1.7 * chance(slot + 1) - 0.85 : 0.1 + 0.8 * chance(slot + 1);
    const [x, y] = where ?? [(across * wide) / 2, 0.24 + 0.2 * chance(slot + 21)];
    const reach = 1 - STARS_AT / eye.far;
    return { x: Math.max(-0.46 * wide, Math.min(0.46 * wide, x)) * reach, y: eye.y + (y - eye.y) * reach, z: STARS_AT };
  };

  const land: Land = {
    group,
    water,
    facing: { rises: 0.04, sets: 0.44 },
    weather: { cloud: 0.34, fog: [0.0012, 0.004, 0.6], ground: WATER },
    moon: { wide: [0.68, 0.13], upright: [0.4, 0.12] },
    fit(wide, far, bare) {
      const upright = wide < 0.8;
      if (bare) {
        /* All of the bank is in sight then, so its lower edge has to be under the window. */
        const scale = upright ? 880 : acrossWindow(1452, wide);
        const eye = grounded(0.2, HORIZON, SAND_ENDS, scale);
        placed = new Placed({ eye, far, horizon: HORIZON, scale, column: upright ? 900 : 750, at: 0 });
        photograph.place(placed);
        lanterns.place(placed);
        return eye;
      }
      const eye = upright ? 0.24 : 0.2;
      nestIn = upright ? nestOnPhone(wide) : NEST;
      placed = new Placed(upright ? { eye, far, horizon: HORIZON, scale: 1290, column: 900, at: 0 } : { eye, far, horizon: HORIZON, scale: besidePicture(1410, wide), column: 1476, at: wide / 2 + 0.05 });
      photograph.place(placed);
      lanterns.place(placed);
      return eye;
    },
    step(now) {
      boats.forEach(({ mesh, home }, i) => {
        mesh.position.set(home.x + 0.015 * Math.sin(now.time * 0.13 + i * 2), home.y + 0.006 * Math.sin(now.time * 0.75 + i * 1.9), home.z);
        mesh.rotation.z = 0.006 * Math.sin(now.time * 0.6 + i * 2.6);
      });
      cobra.step(now.passed);
      snake.visible = cobra.isHere;
      if (cobra.isHere) {
        if (now.passed) pose(cobra.up, cobra.hood, now.time * (cobra.isCharmed ? 0.8 : 2.1));
        else pose(1, 1, 0);
        const { x, y, z } = nest();
        const slides = smooth(0, 1, cobra.gone);
        snake.scale.setScalar(nestIn.size);
        snake.position.set(x + slides * 1.7, y - 0.05 * smooth(0.6, 1, slides), z + slides * 0.3);
        if (cobra.gone > 0.3 && rose === 1) {
          rose = 2;
          words = FOUND["sri-yukteswar"];
        }
      }
      const { t, nth } = surfacing(now.still - SHY_AFTER_S, 15, 1.9);
      const at = { x: (now.wide < 0.8 ? -0.5 : 0.3) + 2.2 * chance(nth + 2), y: WATER, z: -5 - 2 * chance(nth + 8) };
      leap(river, t, at, { long: 0.4, reach: 0.45, high: 0.05, facing: nth % 2 ? 1 : -1, rolls: 0.5 });
      if (river.visible && t > 0.4 && t < 0.4 + now.passed) water.touch(at.x, at.z, 0.22);
      birds.step(now.time, now.day > 0.3);
    },
    burning(now, offered): Burning[] {
      const places = offered.map((lamp) => starAt(lamp, now));
      stars.set(places);
      const shine = places.map(({ x, y, z }, i): Burning => ({ x, y: y - 0.4, z, size: 0.62 * (1 + 1.2 * Math.exp(-(offered[i]?.age ?? 9))), lean: 0, height: 1, lit: Math.min(1, offered[i]?.age ?? 1), seed: i * 3 }));
      /* A lantern on each boat after dark. */
      const aboard = now.day < 0.35 ? ([[700, 668, 744], [250, 640, 772], [1345, 625, 766], [548, 612, 640]] as const).map(([column, row, foot], i): Burning => ({ ...placed.at(column, row, placed.onLevel(foot, WATER) * 0.97), size: 0.07 * (i === 3 ? 1.5 : 1), lean: 0, height: 1, lit: 0.9, seed: i * 9, ...(i < 3 && { reach: 1.1, power: 0.7 }) })) : [];
      return [...shine, ...aboard, ...onHisNight(now)];
    },
    spots(): Record<string, Spot3> {
      const { x, y, z } = nest();
      return { man: placed.at(MAN.column, MAN.row, placed.onLevel(1058, SAND)), sand: { x, y: y + (cobra.isHere ? 0.46 : 0.12), z } };
    },
    lampStands(now, offered) {
      const last = offered.at(-1);
      const at = last && starAt(last, now);
      return at && { ...at, y: at.y - 2.4 };
    },
    landing: ({ x, y }): Point | undefined => (y > 0.22 ? [x, y] : undefined),
    takes: onWater({ high: () => WATER, near: 3, far: 9, pace: 0.003, size: 0.17 }),
    touch(at) {
      const isSand = placed.touched(at, (column, row) => placed.onLevel(footOf(column, row), SAND)).row > SHORE;
      if (at.kind === "tap" || at.kind === "down") {
        if (cobra.isHere) cobra.clap();
        else if (isSand) land.secret!();
      }
      const on = onLevel(at, WATER);
      if (!on || on.z > -2.4 || on.z < -30) return false;
      water.touch(on.x, on.z, at.kind === "move" ? 0.05 : 0.2);
      return true;
    },
    secret() {
      if (cobra.isHere) return cobra.clap();
      cobra.rise();
      rose = 1;
      words = "A cobra! Tap in rhythm, as if you were clapping.";
    },
    says() {
      const said = words;
      words = undefined;
      return said;
    },
  };
  return land;
}
