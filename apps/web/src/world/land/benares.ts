import type { Afloat, Point } from "@yogananda/core";
import { CylinderGeometry, Group, InstancedMesh, Matrix4 } from "three";
import type { Burning } from "../fire.ts";
import { stuff } from "../stuff.ts";
import { VESSELS } from "../vessels.ts";
import { Water } from "../water.ts";
import { chance, dolphin, flock, leap, SHY_AFTER_S, surfacing } from "./animals.ts";
import { type Land, type Now, onLevel, type Spot3 } from "./land.ts";
import { NightLights } from "./night-lights.ts";
import { acrossWindow, along, besidePicture, Placed, Sheet, together } from "./photograph.ts";
import { inView, SetLamps } from "./set-lamps.ts";
import { onWater } from "../taken.ts";

const WATER = -0.56;
const HORIZON = 798;
/** The last row of the photograph over the water, all along the steps. */
const shore = along([[0, 832], [150, 842], [290, 850], [440, 862], [640, 893], [820, 905], [950, 912], [1180, 922], [1200, 946], [1500, 948]]);
const BOAT = { column: 350, row: 906 };
/** How many lamps are on the river on any night, and on a night to remember him. */
const [ON_THE_RIVER, ON_A_FEAST] = [26, 46];

/** The Ganges at Benares around 1890, while he lived there: the steps, the temples and the old city, with lamps on the water. */
export async function makeBenares(): Promise<Land> {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 1.3, steep: 0.045, toward: 1.1 }, deep: "#1b2a24", shallow: "#5d705c" });
  /* The city climbs away from the river. */
  const away = (column: number, row: number, placed: Placed) => placed.onLevel(shore(column), WATER) * (1 + 0.0011 * Math.max(0, shore(column) - row));
  const [city, farther, onward, boat] = await Promise.all([
    Sheet.of("benares-city", { away, steps: [48, 12], order: 2 }),
    Sheet.of("benares-city", { away: (column, row, placed) => 2.2 * away(44 - column, row, placed), steps: [48, 12], mirrored: 22, order: 1 }),
    Sheet.of("benares-city", { away: (column, row, placed) => away(2948 - column, row, placed), part: [1200, 40, 1474, 950], steps: [12, 12], mirrored: 1474, order: 2 }),
    Sheet.of("benares-boat", { away: (_, __, placed) => placed.onLevel(BOAT.row, WATER), pivot: [BOAT.column, BOAT.row], order: 3 }),
  ]);
  const photograph = together([farther, onward, city, boat]);
  const windows = new NightLights(
    [
      { from: [205, 440], to: [640, 480], many: 9 },
      { from: [460, 340], to: [640, 410], many: 7 },
      { from: [70, 540], to: [560, 660], many: 13 },
      { from: [40, 700], to: [1460, 800], many: 34 },
      { from: [60, 800], to: [1440, 850], many: 44 },
      { from: [900, 520], to: [1100, 600], many: 5 },
      { from: [1310, 460], to: [1460, 640], many: 6 },
    ],
    { away, size: 0.014 },
  );
  const river = dolphin(true);
  const kites = flock(5, { y: 3.4, z: -20, wide: 15, size: 0.26, pace: 0.7 });

  const leaf = new CylinderGeometry(1, 0.55, 0.34, 9, 1, true);
  const leaves = new InstancedMesh(leaf, stuff({ bothSides: true, surface: "albedo = vec3(0.1, 0.13, 0.04) * (0.6 + 0.7 * noise3(vOwn * 9.0));" }), ON_A_FEAST);
  leaves.frustumCulled = false;
  const lamps = new SetLamps({
    vessel: VESSELS.leafBoat,
    size: 0.19,
    reach: 1.3,
    power: 0.9,
    places: inView(WATER, [[0.55, -3.4], [0.86, -4.2], [0.3, -5], [0.7, -4.6], [0.93, -3.3], [0.46, -5.6], [0.77, -3.8], [0.2, -4.2]]),
    at: ([x, z]) => ({ x, y: WATER, z }),
    /* The river takes them along. */
    moves: ({ x, z }, slot, age, time) => ({ x: x + 0.7 * Math.sin(age * 0.006) + 0.05 * Math.sin(age * 0.23 + slot * 2.4), y: WATER + 0.008 * Math.sin(time * 0.9 + slot * 1.7), z }),
  });
  group.add(water.mesh, photograph.group, windows.points, river, kites.group, leaves, lamps.group);
  let placed = new Placed({ eye: 0, far: 1.5, horizon: HORIZON, scale: 1200, column: 0, at: 0 });

  /** The lamps that others have set on the river, drifting past the steps. */
  const drifting = (now: Now, offered: Afloat[]): Burning[] => {
    const shown = now.feast ? ON_A_FEAST : Math.round(ON_THE_RIVER * Math.min(1, Math.max(0.3, (now.lamps - 0.4) * 1.9)));
    /* Those near a lamp just set burn up to greet it. */
    const newest = offered.at(-1);
    const greets = newest && newest.age < 14 ? 0.7 * Math.sin(Math.PI * (newest.age / 14)) : 0;
    return Array.from({ length: shown }, (_, i): Burning => {
      const z = -1.6 - 6 * chance(i) ** 1.3;
      const span = 0.62 * now.wide * (1 - z / now.eye.far);
      const x = ((((chance(i + 50) + now.time * 0.0032 * (0.7 + 0.6 * chance(i + 90))) % 1) + 1) % 1) * span * 2 - span;
      const size = 0.1 + 0.04 * chance(i + 7);
      const y = WATER + 0.035 + 0.006 * Math.sin(now.time * 1.1 + i);
      leaves.setMatrixAt(i, new Matrix4().makeScale(size * 0.62, size * 0.62, size * 0.62).setPosition(x, y - 0.012, z));
      return { x, y: y + size * 0.12, z, size, lean: 0.12 * Math.sin(now.time * 0.8 + i * 1.7), height: 1, lit: (0.75 + 0.2 * chance(i + 3)) * (1 + greets), seed: i * 1.7, ...(i < 3 && { reach: 0.8, power: 0.5 }) };
    });
  };

  return {
    group,
    water,
    facing: { rises: 0.42, sets: 0.06 },
    weather: { cloud: 0.3, fog: [0.0016, 0.006, 0.4], ground: WATER },
    moon: { wide: [0.4, 0.1], upright: [0.46, 0.055] },
    fit(wide, far, bare) {
      const upright = wide < 0.8;
      const eye = upright ? 0.17 : bare ? -0.18 : -0.12;
      placed = new Placed(bare && !upright ? { eye, far, horizon: HORIZON, scale: acrossWindow(1452, wide), column: 749, at: 0 } : upright ? { eye, far, horizon: HORIZON, scale: Math.min(2250, 580 / (wide / 2 + 0.02)), column: 1010 - 300 * Math.max(0, wide - 0.5), at: 0 } : { eye, far, horizon: HORIZON, scale: Math.min(1190, besidePicture(1454, wide)), column: 1476, at: wide / 2 + 0.09 });
      photograph.place(placed);
      windows.place(placed);
      return eye;
    },
    step(now) {
      const { x, y, z } = boat.home;
      boat.mesh.position.set(x + 0.06 * Math.sin(now.time * 0.09), y + 0.006 * Math.sin(now.time * 0.8), z);
      boat.mesh.rotation.z = 0.012 * Math.sin(now.time * 0.7);
      const { t, nth } = surfacing(now.still - SHY_AFTER_S, 15, 1.9);
      const at = { x: (now.wide < 0.8 ? -0.5 : 0.5) + 1.6 * chance(nth + 2), y: WATER, z: -3.2 - 1.4 * chance(nth + 8) };
      leap(river, t, at, { long: 0.4, reach: 0.45, high: 0.05, facing: nth % 2 ? 1 : -1, rolls: 0.5 });
      if (river.visible && t > 0.4 && t < 0.4 + now.passed) water.touch(at.x, at.z, 0.22);
      kites.step(now.time, now.day > 0.35);
    },
    burning(now, offered) {
      const own = lamps.burning(offered, now);
      const all = drifting(now, offered);
      leaves.count = all.length;
      leaves.instanceMatrix.needsUpdate = true;
      return [...own, ...all];
    },
    spots(): Record<string, Spot3> {
      return { boat: placed.at(350, 762, placed.onLevel(BOAT.row, WATER)), flowers: placed.at(1000, 712, placed.onLevel(shore(1000), WATER)) };
    },
    lampStands: (now, offered) => lamps.standing(offered, now).at(-1),
    landing(at): Point | undefined {
      const on = onLevel(at, WATER);
      return on && on.z < -1 ? [on.x, Math.max(-8, on.z)] : undefined;
    },
    takes: onWater({ high: () => WATER, near: 1.5, far: 6, pace: 0.0036, size: 0.12 }),
    touch(at) {
      const on = onLevel(at, WATER);
      if (on && on.z > -30) water.touch(on.x, on.z, at.kind === "move" ? 0.05 : 0.2);
      return on !== undefined;
    },
  };
}
