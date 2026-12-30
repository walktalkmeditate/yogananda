import type { Afloat, Point } from "@yogananda/core";
import { BoxGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh } from "three";
import type { Burning } from "../fire.ts";
import { stuff } from "../stuff.ts";
import { VESSELS } from "../vessels.ts";
import { Water } from "../water.ts";
import { chance, dolphin, flock, leap, SHY_AFTER_S, surfacing } from "./animals.ts";
import { cloth, hull, person, planks } from "./boat.ts";
import { city } from "./city.ts";
import { type Land, type Now, onLevel, type Spot3 } from "./land.ts";
import { dice } from "./rough.ts";
import { inView, SetLamps } from "./set-lamps.ts";

const WATER = -0.56;
/** How many lamps are on the river on any night, on a night to remember him, and how many people sit on the steps. */
const [ON_THE_RIVER, ON_A_FEAST, SITTERS] = [26, 46, 9];

/** The Raja's boat: broad and low, with a canopy on four poles. A unit long. */
function barge(): Group {
  const boat = new Group();
  const wood = planks("vec3(0.2, 0.11, 0.055)");
  boat.add(new Mesh(hull(1, 0.24, 0.1, 0.7), wood));
  const roof = new Mesh(new BoxGeometry(0.36, 0.012, 0.2), cloth("vec3(0.55, 0.2, 0.08)"));
  roof.position.y = 0.27;
  boat.add(roof);
  for (const x of [-0.16, 0.16]) for (const z of [-0.085, 0.085]) {
    const pole = new Mesh(new CylinderGeometry(0.004, 0.004, 0.24, 5), wood);
    pole.position.set(x, 0.15, z);
    boat.add(pole);
  }
  const robes = [cloth("vec3(0.62, 0.56, 0.44)"), cloth("vec3(0.4, 0.15, 0.06)")];
  [[-0.05, 0.02, true], [0.08, -0.02, true], [0.4, 0, false]].forEach(([x, z, sits], i) => {
    const one = new Mesh(person(sits as boolean), robes[i % 2]!);
    one.position.set(x as number, 0.045, z as number);
    one.scale.setScalar(0.19);
    boat.add(one);
  });
  return boat;
}

/** The Ganges at Benares, looking across to the steps and the old city, with lamps on the water. */
export function makeBenares(): Land {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 1.3, steep: 0.045, toward: 1.1 }, deep: "#12261f", shallow: "#4d6b50" });
  const town = city({ long: 40, high: 2.3, seed: 5 });
  const farther = city({ long: 40, high: 2, seed: 21 });
  const boat = barge();
  const river = dolphin(true);
  const kites = flock(4, { y: 3.1, z: -22, wide: 17, size: 0.3, pace: 0.7 });

  /* People on the lowest steps, and a basket of marigolds by the one who sells them. */
  const shawls = [cloth("vec3(0.6, 0.52, 0.4)"), cloth("vec3(0.5, 0.2, 0.06)"), cloth("vec3(0.35, 0.3, 0.27)")];
  const people = new Group();
  const roll = dice(9);
  for (let i = 0; i < SITTERS; i += 1) {
    const one = new Mesh(person(roll() < 0.65), shawls[i % shawls.length]!);
    const step = Math.floor(roll() * 4);
    one.position.set((roll() - 0.5) * 17, 0.01 + step * 0.075, 0.03 - step * 0.14 - 0.09);
    one.scale.setScalar(0.36);
    one.rotation.y = roll() * 6;
    people.add(one);
  }
  const garlands = new InstancedMesh(new IcosahedronGeometry(0.035, 1), stuff({ surface: "albedo = vec3(0.85, 0.32, 0.02) * (0.6 + 0.6 * noise3(vAt * 60.0));" }), 60);
  const seller = { x: 3.4, y: 0.17, z: 0.02 };
  for (let i = 0; i < 60; i += 1) garlands.setMatrixAt(i, new Matrix4().makeTranslation(seller.x + 0.2 * (roll() - 0.5) * 1.6, seller.y - 0.09 + 0.07 * roll(), seller.z + 0.14 * (roll() - 0.5)));
  people.add(garlands);
  town.add(people);

  const leaf = new Mesh(new CylinderGeometry(1, 0.55, 0.34, 9, 1, true), stuff({ bothSides: true, surface: "albedo = vec3(0.1, 0.13, 0.04) * (0.6 + 0.7 * noise3(vOwn * 9.0));" }));
  const leaves = new InstancedMesh(leaf.geometry, leaf.material, ON_A_FEAST);
  leaves.frustumCulled = false;
  const lamps = new SetLamps({
    vessel: VESSELS.leafBoat,
    size: 0.19,
    reach: 1.3,
    power: 0.9,
    places: inView(WATER, [[0.55, -5.5], [0.86, -7], [0.45, -9], [0.7, -8.4], [0.93, -5.4], [0.6, -11], [0.77, -6.1], [0.5, -7.2]]),
    at: ([x, z]) => ({ x, y: WATER, z }),
    /* The river takes them along. */
    moves: ({ x, z }, slot, age, time) => ({ x: x + 0.7 * Math.sin(age * 0.006) + 0.05 * Math.sin(age * 0.23 + slot * 2.4), y: WATER + 0.008 * Math.sin(time * 0.9 + slot * 1.7), z }),
  });
  group.add(town, farther, boat, river, kites.group, leaves, lamps.group, water.mesh);
  let boatSize = 2;

  /** The lamps that others have set on the river, drifting past the steps. */
  const drifting = (now: Now, offered: Afloat[]): Burning[] => {
    const shown = now.feast ? ON_A_FEAST : Math.round(ON_THE_RIVER * Math.min(1, Math.max(0.3, (now.lamps - 0.4) * 1.9)));
    const width = now.wide < 0.8 ? 4.6 : 11;
    /* Those near a lamp just set burn up to greet it. */
    const newest = offered.at(-1);
    const greets = newest && newest.age < 14 ? 0.7 * Math.sin(Math.PI * (newest.age / 14)) : 0;
    return Array.from({ length: shown }, (_, i): Burning => {
      const away = 4.6 + 11 * chance(i) ** 1.2;
      const span = width * (0.55 + away / 13);
      const x = ((((chance(i + 50) + now.time * 0.0032 * (0.7 + 0.6 * chance(i + 90))) % 1) + 1) % 1) * span * 2 - span * 0.86;
      const size = 0.13 + 0.05 * chance(i + 7);
      const y = WATER + 0.05 + 0.006 * Math.sin(now.time * 1.1 + i);
      leaves.setMatrixAt(i, new Matrix4().makeScale(size * 0.62, size * 0.62, size * 0.62).setPosition(x, y - 0.015, -away));
      return { x, y: y + size * 0.12, z: -away, size, lean: 0.12 * Math.sin(now.time * 0.8 + i * 1.7), height: 1, lit: (0.75 + 0.2 * chance(i + 3)) * (1 + greets), seed: i * 1.7, ...(i < 3 && { reach: 1, power: 0.5 }) };
    });
  };

  return {
    group,
    water,
    facing: { rises: 0.42, sets: 0.06 },
    weather: { cloud: 0.3, fog: [0.0042, 0.013, 0.6], ground: WATER },
    moon: { turned: 0.03, high: 0.37 },
    fit(wide) {
      const upright = wide < 0.8;
      town.position.set(upright ? 6 : 11, WATER, upright ? -15 : -13.5);
      town.rotation.y = -0.34;
      farther.position.set(upright ? -16 : -22, WATER, -27);
      farther.rotation.y = -0.1;
      boatSize = upright ? 1.35 : 2.1;
      boat.userData["at"] = upright ? { x: 0.75, z: -8.6 } : { x: 3.3, z: -8.4 };
      boat.scale.setScalar(boatSize);
      return upright ? 0.17 : 0.03;
    },
    step(now) {
      const { x, z } = boat.userData["at"] as { x: number; z: number };
      boat.position.set(x + 0.5 * Math.sin(now.time * 0.021), WATER + 0.01 * Math.sin(now.time * 0.8), z);
      boat.rotation.set(0.016 * Math.sin(now.time * 0.7), -0.18, 0.014 * Math.sin(now.time * 0.53));
      const { t, nth } = surfacing(now.still - SHY_AFTER_S, 15, 1.9);
      const at = { x: (now.wide < 0.8 ? -0.7 : 0.6) + 2.8 * chance(nth + 2), y: WATER, z: -5.4 - 2.4 * chance(nth + 8) };
      leap(river, t, at, { long: 0.95, reach: 0.8, high: 0.1, facing: nth % 2 ? 1 : -1, rolls: 0.5 });
      if (river.visible && t > 0.4 && t < 0.4 + now.passed) water.touch(at.x, at.z, 0.22);
      kites.step(now.time, now.day > 0.35);
      leaves.count = now.feast ? ON_A_FEAST : ON_THE_RIVER;
    },
    burning(now, offered) {
      const own = lamps.burning(offered, now);
      const all = drifting(now, offered);
      leaves.count = all.length;
      leaves.instanceMatrix.needsUpdate = true;
      return [...own, ...all];
    },
    spots(): Record<string, Spot3> {
      town.updateMatrixWorld();
      const flowers = garlands.localToWorld(garlands.position.clone().set(seller.x, seller.y + 0.3, seller.z));
      return { boat: { x: boat.position.x, y: WATER + 0.34 * boatSize, z: boat.position.z }, flowers: { x: flowers.x, y: flowers.y, z: flowers.z } };
    },
    lampStands: (now, offered) => lamps.standing(offered, now).at(-1),
    landing(at): Point | undefined {
      const on = onLevel(at, WATER);
      return on && on.z < -2.5 ? [on.x, Math.max(-12, on.z)] : undefined;
    },
    touch(at) {
      const on = onLevel(at, WATER);
      if (on && on.z > -30) water.touch(on.x, on.z, at.kind === "move" ? 0.05 : 0.2);
      return on !== undefined;
    },
  };
}
