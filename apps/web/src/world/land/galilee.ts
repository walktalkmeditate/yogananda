import { type Afloat, type Point, Storm } from "@yogananda/core";
import { CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from "three";
import type { Burning } from "../fire.ts";
import { stuff } from "../stuff.ts";
import { Water } from "../water.ts";
import { chance, fish, flock, leap, SHY_AFTER_S, surfacing } from "./animals.ts";
import { fishingBoat } from "./boat.ts";
import { ground, hillside } from "./ground.ts";
import { type Land, type Now, onLevel, type Spot3, type Touch } from "./land.ts";
import { remembered } from "./remembered.ts";
import { dice, noise, rolling } from "./rough.ts";
import { inView, SetLamps } from "./set-lamps.ts";

const WATER = -0.62;
/** How steep the small waves are, on the still lake and in the storm, and how high the swells stand then. */
const [LIKE_GLASS, BROKEN, SWELL] = [0.006, 0.13, 0.5];
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Round stones, as lie along that lake. */
function stones(many: number, place: (roll: () => number) => { at: Vector3; size: number }): InstancedMesh {
  const roll = dice(31);
  const mesh = new InstancedMesh(new IcosahedronGeometry(1, 2), stuff({ surface: "float broken = noise3(vAt * 11.0) * 0.6 + noise3(vAt * 37.0) * 0.4; albedo = vec3(0.27, 0.235, 0.2) * (0.35 + 0.95 * broken); n = bumped(n, broken, 0.012); gloss = 0.14;" }), many);
  for (let i = 0; i < many; i += 1) {
    const { at, size } = place(roll);
    mesh.setMatrixAt(i, new Matrix4().compose(at, new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), roll() * 6), new Vector3(size * (0.8 + roll() * 0.7), size * 0.5, size)));
  }
  mesh.frustumCulled = false;
  return mesh;
}

/** The Sea of Galilee from its western shore. A storm is on it, until someone rests a hand on the water. */
export function makeGalilee(): Land {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 1.7, steep: BROKEN, toward: 0.35 }, deep: "#0a2733", shallow: "#3a7a80", swells: 7.5 });
  const storm = new Storm();

  const golan = new Mesh(
    ground({
      x: [-160, 160],
      z: [-95, -190],
      steps: [200, 60],
      high: (x, z) => WATER - 0.6 + smooth(-95, -135, z) * (7.5 + 7 * rolling(x * 0.018 + 2, z * 0.02) + 2.4 * noise(x * 0.07, z * 0.07) + 7 * Math.exp(-(((x + 55) / 45) ** 2))),
    }),
    hillside("vec3(0.36, 0.28, 0.18)", "vec3(0.2, 0.21, 0.1)"),
  );

  const beach = new Group();
  const shoreAt = (x: number, z: number) => WATER - 0.55 + 1.05 * smooth(-3.4, 1.4, x + 0.55 * z + 0.9 * (rolling(z * 0.4, 5) - 0.5));
  beach.add(new Mesh(ground({ x: [-7, 9], z: [2.6, -14], steps: [70, 70], high: (x, z) => shoreAt(x, z) + 0.06 * noise(x * 3, z * 3) }), hillside("vec3(0.36, 0.3, 0.22)", "vec3(0.27, 0.23, 0.17)")));
  beach.add(stones(420, (roll) => {
    const [x, z] = [-3.2 + 9 * roll(), 2.4 - 12.4 * roll()];
    return { at: new Vector3(x, shoreAt(x, z) + 0.03, z), size: 0.05 + 0.16 * roll() ** 3 };
  }));
  /* Coals on the shore, with fish and bread laid by them. */
  const hearth = { x: 1.7, z: -3.1 };
  const wood = stuff({ surface: "albedo = vec3(0.05, 0.035, 0.025); glows = EMBER * (0.7 + 2.6 * smoothstep(0.45, 0.75, noise3(vOwn * 11.0 + vec3(0.0, -uTime * 0.2, 0.0)))) * (0.55 + 0.45 * uLamps);" });
  for (let i = 0; i < 7; i += 1) {
    const log = new Mesh(new CylinderGeometry(0.03, 0.036, 0.42, 7).rotateZ(Math.PI / 2), wood);
    log.position.set(hearth.x + 0.05 * Math.cos(i), shoreAt(hearth.x, hearth.z) + 0.07 + 0.012 * i, hearth.z + 0.05 * Math.sin(i * 2));
    log.rotation.y = i * 0.9;
    beach.add(log);
  }
  const loaf = new Mesh(new IcosahedronGeometry(0.1, 3).scale(1.35, 0.62, 1), stuff({ surface: "albedo = vec3(0.42, 0.24, 0.1) * (0.6 + 0.6 * noise3(vAt * 24.0));" }));
  loaf.position.set(hearth.x + 0.55, shoreAt(hearth.x + 0.55, hearth.z + 0.2) + 0.09, hearth.z + 0.2);
  beach.add(loaf);

  const boat = fishingBoat();
  const fishes = fish();
  const gulls = flock(5, { y: 3.4, z: -26, wide: 20, size: 0.34, pace: 1.1 });
  const lamps = new SetLamps({
    size: 0.2,
    reach: 1.5,
    power: 1,
    places: inView(WATER, [[0.52, -7.5], [0.82, -9.5], [0.62, -12], [0.93, -7], [0.45, -14], [0.72, -6.4], [0.88, -13], [0.56, -10]]),
    at: ([x, z]) => ({ x, y: WATER, z }),
    moves: ({ x, z }, slot, age, time) => {
      const at = { x: x + 0.05 * Math.sin(age * 0.23 + slot * 2.4), z };
      return { ...at, y: water.floating(at.x, at.z).y + 0.006 * Math.sin(time * 0.9 + slot) };
    },
  });
  group.add(golan, beach, boat, fishes, gulls.group, lamps.group, water.mesh);

  const weather = { cloud: 0.5, fog: [0.0032, 0.014, 1.1] as [number, number, number], ground: WATER };
  let held = false;
  let heldAt = { x: 0, z: 0 };
  let rings = 0;
  let words: string | undefined;
  let size = 3;

  const onHisNight = remembered(40, (i, { wide, eye }) => {
    const z = -5 - 13 * chance(i) ** 1.2;
    const x = (chance(i + 70) - 0.5) * wide * (1 - z / eye.far) * 0.96;
    return { x, y: water.floating(x, z).y + 0.03, z, size: 0.15 };
  });
  const still = (now: Now, offered: Afloat[]) => {
    const hand = held || offered.some(({ age }) => age < 7);
    if (held && now.time - rings > 0.62) {
      rings = now.time;
      water.touch(heldAt.x, heldAt.z, 0.1 + 0.12 * storm.rough);
    }
    if (storm.step(hand, now.passed)) words = "“Peace, be still.” Mark 4:39";
    const rough = now.passed ? smooth(0, 1, storm.rough) : 0;
    water.steep = LIKE_GLASS + (BROKEN - LIKE_GLASS) * rough;
    water.swell = SWELL * rough;
    weather.cloud = 0.16 + 0.72 * rough;
  };

  return {
    group,
    water,
    weather,
    facing: { rises: 0.045, sets: 0.53 },
    moon: { turned: 0.055, high: 0.36 },
    fit(wide) {
      const upright = wide < 0.8;
      size = upright ? 1.9 : 3.1;
      beach.position.set(upright ? 0.4 : 2.6, 0, upright ? -3.4 : -1.2);
      boat.userData["at"] = upright ? { x: 0.25, z: -13 } : { x: 2.6, z: -13 };
      boat.scale.setScalar(size);
      return upright ? 0.19 : 0.07;
    },
    step(now) {
      const { x, z } = boat.userData["at"] as { x: number; z: number };
      const { y, across, away } = water.floating(x, z);
      boat.position.set(x + 0.25 * Math.sin(now.time * 0.05), y, z);
      boat.rotation.set(-away * 0.7 + 0.012 * Math.sin(now.time * 0.7), 0.35, across * 0.8 + 0.014 * Math.sin(now.time * 0.53));
      const { t, nth } = surfacing(storm.rough === 0 ? now.still - SHY_AFTER_S : 0, 11, 0.95);
      const at = { x: (now.wide < 0.8 ? -1.2 : 0.4) + 3.4 * chance(nth), y: WATER, z: -5 - 4.5 * chance(nth + 5) };
      leap(fishes, t, at, { long: 0.36, reach: 0.95, high: 0.5, facing: nth % 2 ? 1 : -1 });
      if (fishes.visible && t > 0.93 && now.time - rings > 0.3) {
        rings = now.time;
        water.touch(fishes.position.x, at.z, 0.3);
      }
      gulls.step(now.time, now.day > 0.3);
    },
    burning(now, offered): Burning[] {
      still(now, offered);
      const { x, y, z } = this.blaze!();
      return [
        { x, y: y - 0.03, z, size: 0.34, lean: 0.1 * Math.sin(now.time * 1.3), height: 1, lit: 0.9, seed: 13, reach: 2.4, power: 1.1 },
        { x: x + 0.1, y: y - 0.04, z: z + 0.03, size: 0.24, lean: -0.1, height: 1, lit: 0.85, seed: 29 },
        { x: x - 0.11, y: y - 0.04, z: z + 0.02, size: 0.2, lean: 0.12, height: 1, lit: 0.8, seed: 43 },
        ...lamps.burning(offered, now),
        ...onHisNight(now),
      ];
    },
    blaze: () => ({ x: beach.position.x + hearth.x, y: shoreAt(hearth.x, hearth.z) + 0.17, z: beach.position.z + hearth.z }),
    spots: (): Record<string, Spot3> => ({
      boat: { x: boat.position.x, y: boat.position.y + 0.42 * size, z: boat.position.z },
      coals: { x: beach.position.x + hearth.x, y: shoreAt(hearth.x, hearth.z) + 0.55, z: beach.position.z + hearth.z },
    }),
    lampStands: (now, offered) => lamps.standing(offered, now).at(-1),
    landing(at): Point | undefined {
      const on = onLevel(at, WATER);
      return on && on.z < -2.5 && on.z > -40 ? [on.x, on.z] : undefined;
    },
    touch(at: Touch) {
      const on = onLevel(at, WATER);
      held = at.kind !== "up" && at.kind !== "tap" && on !== undefined && on.z > -90;
      if (on) heldAt = on;
      return held;
    },
    secret() {
      held = true;
      heldAt = { x: 1.5, z: -6 };
      setTimeout(() => (held = false), 5600);
    },
    says() {
      const said = words;
      words = undefined;
      return said;
    },
  };
}
