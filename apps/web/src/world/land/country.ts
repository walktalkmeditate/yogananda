import { Group, Mesh } from "three";
import { Water } from "../water.ts";
import { chance, SHY_AFTER_S } from "./animals.ts";
import { fishingBoat } from "./boat.ts";
import { city } from "./city.ts";
import { ground, hillside, snowyRock } from "./ground.ts";
import { hermitage } from "./hermitage.ts";
import { type Land, type Now, onLevel } from "./land.ts";
import { palms } from "./palm.ts";
import { remembered } from "./remembered.ts";
import { ridged, rolling } from "./rough.ts";
import { CYPRESS, trees } from "./tree.ts";

const WATER = -0.62;
const GLIMMERS = 22;
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * One country made of all five places, on one water: the snows, highest behind Babaji, the steps of Benares, the boat on
 * Galilee, the palms of Puri, and the house at Encinitas on its bluff.
 */
export function makeCountry(): Land {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 2.6, steep: 0.05, toward: 0.4 }, deep: "#0a2630", shallow: "#2c6a70" });

  const snows = new Mesh(
    ground({
      x: [-190, 190],
      z: [-120, -260],
      steps: [340, 110],
      high(x, z) {
        const back = smooth(-120, -185, z) * (1 - 0.35 * smooth(-205, -260, z));
        const highest = 0.62 + 0.75 * Math.exp(-(((x + 40) / 30) ** 2)) + 0.3 * Math.exp(-(((x - 66) / 40) ** 2)) + 0.3 * Math.exp(-(((x + 128) / 40) ** 2));
        const [wx, wz] = [x + 12 * rolling(x * 0.03, z * 0.03), z + 12 * rolling(x * 0.03 + 9, z * 0.03)];
        return WATER - 1.5 + back * (5 + 29 * highest * ridged(wx * 0.026 + 5.2, wz * 0.026 + 1.3) + 3.4 * ridged(x * 0.11, z * 0.11 + 9));
      },
    }),
    snowyRock(7, 5),
  );
  const hills = new Mesh(
    ground({
      x: [-90, 90],
      z: [-46, -88],
      steps: [120, 34],
      high: (x, z) => WATER - 0.5 + smooth(-46, -66, z) * (0.6 + 9 * rolling(x * 0.045 + 3, z * 0.06) * (0.35 + 0.65 * smooth(2, 34, Math.abs(x + 4)))),
    }),
    hillside(),
  );

  const benares = city({ long: 26, high: 1.9, seed: 12 });
  const boat = fishingBoat();

  const puri = new Group();
  const sand = new Mesh(ground({ x: [-7, 9], z: [2, -7], steps: [60, 34], high: (x, z) => -0.35 + 1.05 * Math.exp(-((x / 5.5) ** 2) - (((z + 2.4) / 3) ** 2)) * (0.75 + 0.5 * rolling(x * 0.7, z * 0.7)) }), hillside("vec3(0.5, 0.42, 0.29)", "vec3(0.3, 0.27, 0.14)"));
  puri.add(sand, palms([
    { x: -1.3, y: 0.35, z: -2, tall: 3.9 }, { x: 0.4, y: 0.4, z: -2.6, tall: 4.7 }, { x: 1.5, y: 0.35, z: -1.7, tall: 3.5 }, { x: 2.6, y: 0.2, z: -2.6, tall: 4.2 }, { x: -2.3, y: 0.15, z: -2.9, tall: 3.1 },
  ]));

  const encinitas = new Group();
  const bluff = new Mesh(
    ground({
      x: [-7, 13],
      z: [3.5, -9],
      steps: [110, 56],
      high(x, z) {
        const edge = x + 0.8 * (rolling(z * 0.5, 3) - 0.5) * 3 + 0.35 * Math.max(0, z) ** 1.5;
        const face = smooth(-3.6, -2.3, edge);
        return -0.4 + 2.5 * face * (0.93 + 0.1 * rolling(x * 0.8, z * 0.8)) + 0.35 * (1 - face) * smooth(-5.4, -3.5, edge) * rolling(x * 2, z * 2);
      },
    }),
    hillside("vec3(0.46, 0.33, 0.21)", "vec3(0.15, 0.2, 0.08)"),
  );
  const house = hermitage();
  house.scale.setScalar(3.4);
  house.position.set(1.5, 2.05, -1.6);
  encinitas.add(bluff, house, trees(CYPRESS, [
    { x: 4.4, y: 2, z: -2.4, tall: 2.7 }, { x: 5.7, y: 2, z: -1.4, tall: 3.2 }, { x: -0.7, y: 2, z: -3.2, tall: 2.3 }, { x: 7.1, y: 2, z: -2.6, tall: 3.4 }, { x: 3.4, y: 2, z: -4, tall: 3 },
  ]));

  const onTheirNight = remembered(48, (i, { wide, eye }) => {
    const z = -4.5 - 13 * chance(i) ** 1.2;
    return { x: (chance(i + 70) - 0.5) * wide * (1 - z / eye.far) * 0.98, y: WATER + 0.03, z, size: 0.15 };
  });
  group.add(snows, hills, benares, boat, puri, encinitas, water.mesh);

  return {
    group,
    water,
    facing: { rises: 0.012, sets: -0.012 },
    weather: { cloud: 0.34, fog: [0.0045, 0.012, 1.4], ground: WATER },
    moon: { turned: 0.075, high: 0.3 },
    fit(wide) {
      const upright = wide < 0.8;
      const spread = Math.max(0.36, wide / 1.6);
      benares.position.set(-18.5 * spread - (upright ? 1.2 : 0), WATER, -19);
      benares.rotation.y = 0.62;
      boat.position.set(upright ? 0.05 : 2.6 * spread, WATER, upright ? -9 : -13);
      boat.scale.setScalar(upright ? 1.15 : 2.5);
      puri.position.set(6.9 * spread, WATER, -20);
      encinitas.position.set(14.5 * spread, WATER, -22);
      snows.position.x = upright ? 22 : 0;
      snows.scale.y = upright ? 1.25 : 1;
      return upright ? 0.02 : 0.055;
    },
    burning: onTheirNight,
    /* Fireflies after dark, and gold dust in the light of day. */
    glimmers({ still, time, day, wide }) {
      const here = smooth(SHY_AFTER_S, SHY_AFTER_S + 8, still);
      if (here === 0 || still === Infinity) return [];
      return Array.from({ length: GLIMMERS }, (_, i) => {
        const [slow, own] = [0.05 + 0.05 * chance(i), i * 2.4];
        const blinks = day > 0.4 ? 0.5 + 0.5 * Math.sin(time * 1.3 + own) : Math.max(0, Math.sin(time * (0.7 + 0.5 * chance(i + 8)) + own * 3)) ** 2;
        return {
          x: wide * (0.5 + 0.47 * Math.sin(time * slow + own) + 0.03 * Math.sin(time * 0.9 + own)),
          y: 0.4 + 0.3 * Math.sin(time * slow * 1.3 + own * 1.7) + 0.02 * Math.sin(time * 1.1 + own),
          size: day > 0.4 ? 0.007 : 0.015,
          shown: here * blinks * (day > 0.4 ? 0.6 : 1),
        };
      });
    },
    touch(at) {
      const on = onLevel(at, WATER);
      if (on && on.z > -30) water.touch(on.x, on.z, at.kind === "move" ? 0.05 : 0.2);
      return on !== undefined;
    },
    step({ time }: Now) {
      boat.rotation.z = 0.022 * Math.sin(time * 0.7);
      boat.rotation.x = 0.016 * Math.sin(time * 0.53 + 1);
      boat.position.y = WATER + (0.02 + 0.02 * Math.sin(time * 0.61)) * (boat.scale.y / 2.5);
    },
  };
}
