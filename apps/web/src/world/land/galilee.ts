import { type Afloat, FOUND, type Point, Storm } from "@yogananda/core";
import { Group } from "three";
import type { Burning } from "../fire.ts";
import { Water } from "../water.ts";
import { chance, fish, flock, leap, SHY_AFTER_S, surfacing } from "./animals.ts";
import { type Land, type Now, onLevel, type Spot3, type Touch } from "./land.ts";
import { NightLights } from "./night-lights.ts";
import { acrossWindow, besidePicture, Placed, Sheet, together } from "./photograph.ts";
import { remembered } from "./remembered.ts";
import { inView, SetLamps } from "./set-lamps.ts";
import { onWater } from "../taken.ts";

const WATER = -0.62;
const HORIZON = 598;
/** How far off the hills on the other shore are drawn, which is far enough that their feet touch the water. */
const HILLS_AWAY = 240;
const BOAT = { column: 770, row: 800 };
const COALS = { column: 255, row: 884 };
/** How steep the small waves are, on the still lake and in the storm, and how high the swells stand then. */
const [LIKE_GLASS, BROKEN, SWELL] = [0.006, 0.13, 0.34];
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** The row at which each stone, and the man who wades, meets the water. */
const footOf = (column: number, row: number): number => {
  if (column > 850) return 960;
  if (column > 510) return 886;
  return row < 836 ? 812 : 1030;
};

/** The Sea of Galilee around 1890, with a fishing boat by the shore. A storm is on it, until someone rests a hand on the water. */
export async function makeGalilee(): Promise<Land> {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 1.7, steep: BROKEN, toward: 0.35 }, deep: "#123c42", shallow: "#4f8f8c", swells: 7.5 });
  const storm = new Storm();
  const hillsAway = () => HILLS_AWAY;
  const [hills, leftward, rightward, stones, boat] = await Promise.all([
    Sheet.of("galilee-hills", { away: hillsAway, order: 1 }),
    Sheet.of("galilee-hills", { away: hillsAway, mirrored: 49, order: 1 }),
    Sheet.of("galilee-hills", { away: hillsAway, mirrored: 1454, order: 1 }),
    Sheet.of("galilee-stones", { away: (column, row, placed) => placed.onLevel(footOf(column, row), WATER), steps: [40, 24], order: 4 }),
    Sheet.of("galilee-boat", { away: (_, __, placed) => placed.onLevel(BOAT.row, WATER), pivot: [BOAT.column, BOAT.row], order: 3 }),
  ]);
  const photograph = together([hills, leftward, rightward, boat, stones]);
  const town = new NightLights([{ from: [1090, 575], to: [1290, 597], many: 12 }, { from: [720, 552], to: [760, 560], many: 1 }], { away: hillsAway, size: 0.008 });
  const fishes = fish();
  const gulls = flock(5, { y: 3.4, z: -26, wide: 20, size: 0.34, pace: 1.1 });
  const lamps = new SetLamps({
    size: 0.2,
    reach: 1.5,
    power: 1,
    places: inView(WATER, [[0.4, -2.6], [0.72, -3], [0.3, -9], [0.9, -2.7], [0.55, -11], [0.6, -2.4], [0.86, -10], [0.2, -8]]),
    at: ([x, z]) => ({ x, y: WATER, z }),
    moves: ({ x, z }, slot, age, time) => {
      const at = { x: x + 0.05 * Math.sin(age * 0.23 + slot * 2.4), z };
      return { ...at, y: water.floating(at.x, at.z).y + 0.006 * Math.sin(time * 0.9 + slot) };
    },
  });
  group.add(water.mesh, photograph.group, town.points, fishes, gulls.group, lamps.group);

  const weather = { cloud: 0.5, fog: [0.0008, 0.0012, 1.1] as [number, number, number], ground: WATER };
  let placed = new Placed({ eye: 0, far: 1.5, horizon: HORIZON, scale: 1212, column: 0, at: 0 });
  let held = false;
  let heldAt = { x: 0, z: 0 };
  let rings = 0;
  let words: string | undefined;
  /** How rough the lake is in the story that is told. Without one, it has the storm that waits for a hand. */
  let told: number | undefined;

  const onHisNight = remembered(40, (i, { wide, eye }) => {
    const z = -2.2 - 12 * chance(i) ** 1.2;
    const x = (chance(i + 70) - 0.5) * wide * (1 - z / eye.far) * 0.96;
    return { x, y: water.floating(x, z).y + 0.03, z, size: 0.13 };
  });
  const still = (now: Now, offered: Afloat[]) => {
    const hand = held || offered.some(({ age }) => age < 7);
    if (held && now.time - rings > 0.62) {
      rings = now.time;
      water.touch(heldAt.x, heldAt.z, 0.1 + 0.12 * storm.rough);
    }
    if (told === undefined && storm.step(hand, now.passed)) words = FOUND.jesus;
    const rough = told ?? (now.passed ? smooth(0, 1, storm.rough) : 0);
    water.steep = LIKE_GLASS + (BROKEN - LIKE_GLASS) * rough;
    water.swell = SWELL * rough;
    weather.cloud = 0.16 + 0.72 * rough;
  };
  const coals = () => placed.at(COALS.column, COALS.row, placed.onLevel(1000, WATER));

  return {
    group,
    water,
    weather,
    facing: { rises: 0.045, sets: 0.53 },
    tell({ clouds }) {
      told = clouds;
    },
    moon: { wide: [0.53, 0.14], upright: [0.3, 0.1] },
    fit(wide, far, bare) {
      const upright = wide < 0.8;
      const eye = upright ? 0.21 : bare ? 0.14 : 0.07;
      placed = new Placed(bare && !upright ? { eye, far, horizon: HORIZON, scale: acrossWindow(1404, wide), column: 752, at: 0 } : upright ? { eye, far, horizon: HORIZON, scale: Math.min(2150, 526 / (wide / 2 + 0.015)), column: 930, at: 0 } : { eye, far, horizon: HORIZON, scale: besidePicture(1408, wide), column: 1456, at: wide / 2 + 0.09 });
      photograph.place(placed);
      town.place(placed);
      return eye;
    },
    step(now) {
      const home = boat.home;
      const { y, across } = water.floating(home.x, home.z);
      const { mesh } = boat;
      mesh.position.set(home.x + 0.02 * Math.sin(now.time * 0.11), home.y + (y - WATER) * 0.6 + 0.006 * Math.sin(now.time * 0.7), home.z);
      mesh.rotation.z = -across * 0.34 + 0.009 * Math.sin(now.time * 0.53);
      const { t, nth } = surfacing(storm.rough === 0 ? now.still - SHY_AFTER_S : 0, 11, 0.95);
      const at = { x: (now.wide < 0.8 ? -0.6 : 0.2) + 1.6 * chance(nth), y: WATER, z: -2.2 - 1.4 * chance(nth + 5) };
      leap(fishes, t, at, { long: 0.24, reach: 0.6, high: 0.3, facing: nth % 2 ? 1 : -1 });
      if (fishes.visible && t > 0.93 && now.time - rings > 0.3) {
        rings = now.time;
        water.touch(fishes.position.x, at.z, 0.3);
      }
      gulls.step(now.time, now.day > 0.3);
    },
    burning(now, offered): Burning[] {
      still(now, offered);
      const { x, y, z } = coals();
      return [
        { x, y, z, size: 0.17, lean: 0.1 * Math.sin(now.time * 1.3), height: 1, lit: 0.9, seed: 13, reach: 1.3, power: 1.1 },
        { x: x + 0.055, y: y - 0.01, z: z + 0.02, size: 0.12, lean: -0.1, height: 1, lit: 0.85, seed: 29 },
        { x: x - 0.055, y: y - 0.01, z: z + 0.02, size: 0.1, lean: 0.12, height: 1, lit: 0.8, seed: 43 },
        ...lamps.burning(offered, now),
        ...onHisNight(now),
      ];
    },
    blaze: coals,
    spots(): Record<string, Spot3> {
      const { x, y, z } = coals();
      return { boat: placed.at(620, 690, placed.onLevel(BOAT.row, WATER)), coals: { x, y: y + 0.26, z } };
    },
    lampStands: (now, offered) => lamps.standing(offered, now).at(-1),
    landing(at): Point | undefined {
      const on = onLevel(at, WATER);
      return on && on.z < -0.8 && on.z > -40 ? [on.x, on.z] : undefined;
    },
    takes: onWater({ high: (x, z) => water.floating(x, z).y, near: 1.7, far: 7, pace: 0.0012, size: 0.12 }),
    touch(at: Touch) {
      const on = onLevel(at, WATER);
      held = at.kind !== "up" && at.kind !== "tap" && on !== undefined && on.z > -90;
      if (on) heldAt = on;
      return held;
    },
    secret() {
      held = true;
      heldAt = { x: 0.8, z: -2.6 };
      setTimeout(() => (held = false), 5600);
    },
    says() {
      const said = words;
      words = undefined;
      return said;
    },
  };
}
