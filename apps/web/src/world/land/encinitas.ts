import { meltingAt, type Point } from "@yogananda/core";
import { CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, Vector3 } from "three";
import type { Burning } from "../fire.ts";
import { stuff } from "../stuff.ts";
import { VESSELS } from "../vessels.ts";
import { Water } from "../water.ts";
import { chance, dolphin, flock, leap, SHY_AFTER_S, surfacing, whale } from "./animals.ts";
import { cloth, hull, planks } from "./boat.ts";
import { ground } from "./ground.ts";
import { hermitage } from "./hermitage.ts";
import { type Land, onLevel, type Spot3 } from "./land.ts";
import { remembered } from "./remembered.ts";
import { dice, rolling } from "./rough.ts";
import { inView, SetLamps } from "./set-lamps.ts";
import { surf } from "./surf.ts";
import { CYPRESS, trees } from "./tree.ts";

const WATER = -1.9;
/** Gray whales pass here from December to April. */
const WHALES = [12, 1, 2, 3, 4];
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Long grass on the edge of the bluff, bending to the sea wind. */
function grass(many: number, at: (roll: () => number) => { x: number; y: number; z: number }): InstancedMesh {
  const roll = dice(61);
  const blade = new PlaneGeometry(0.011, 1, 1, 4).translate(0, 0.5, 0);
  const mesh = new InstancedMesh(
    blade,
    stuff({
      bothSides: true,
      moves: "p.x *= 1.0 - vUv.y * 0.9;",
      sways: "float bends = vUv.y * vUv.y * length(vec3(place[1])); at.x += bends * (0.3 + 0.32 * sin(uTime * 1.3 + at.x * 1.9 + at.z * 2.7) + 0.1 * sin(uTime * 3.7 + at.x * 9.0)); at.y -= bends * 0.14;",
      surface: "albedo = mix(vec3(0.1, 0.12, 0.045), vec3(0.42, 0.34, 0.16), vUv.y) * (0.7 + 0.5 * noise3(vAt * 5.0)); open = 0.4 + 0.6 * vUv.y; glows = inSunlight(albedo, 0.5 * vUv.y * pow(max(0.0, dot(normalize(vAt - cameraPosition), uSun)), 3.0));",
    }),
    many,
  );
  for (let i = 0; i < many; i += 1) {
    const { x, y, z } = at(roll);
    const tall = 0.07 + 0.13 * roll();
    mesh.setMatrixAt(i, new Matrix4().compose(new Vector3(x, y - 0.02, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), roll() * 3), new Vector3(1, tall, 1)));
  }
  mesh.frustumCulled = false;
  return mesh;
}

/** A small sailboat, a unit long. */
function sailboat(): Group {
  const boat = new Group();
  boat.add(new Mesh(hull(1, 0.26, 0.11, 0.35), planks("vec3(0.6, 0.56, 0.5)")));
  const mast = new Mesh(new CylinderGeometry(0.006, 0.008, 1.25, 6).translate(0.05, 0.65, 0), planks());
  const sail = stuff({ bothSides: true, moves: "p.z += 0.09 * sin(3.14159 * uv.x) * (1.0 - uv.y); p.x *= 1.0 - uv.y;", surface: "albedo = vec3(0.82, 0.79, 0.72); glows = inSunlight(albedo, 0.35 * max(0.0, -dot(n, uSun)));" });
  const main = new Mesh(new PlaneGeometry(0.5, 1.08, 8, 12).translate(0.25, 0.54, 0), sail);
  main.scale.x = -1;
  main.position.set(0.035, 0.14, 0);
  const jib = new Mesh(new PlaneGeometry(0.36, 0.86, 8, 12).translate(0.18, 0.43, 0), cloth("vec3(0.8, 0.77, 0.7)"));
  jib.geometry = main.geometry.clone().scale(0.72, 0.8, 1);
  jib.material = sail;
  jib.position.set(0.075, 0.14, 0);
  boat.add(mast, main, jib);
  return boat;
}

/** The bluff at Encinitas, over the Pacific. For someone who sits still, all of it melts into light. */
export function makeEncinitas(): Land {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 5.5, steep: 0.06, toward: -0.2 }, deep: "#08262f", shallow: "#2f8584", ...surf({ out: "vAt.x - 2.3 - 0.5 * sin(vAt.z * 0.17)", along: "vAt.z", apart: 4.2, reach: 15 }) });
  const edge = (z: number) => 0.55 - 0.035 * z + 0.55 * (rolling(z * 0.4, 3) - 0.5) + 0.14 * (rolling(z * 1.9, 8) - 0.5);
  const land = (x: number, z: number) => {
    const out = x - edge(z);
    const face = smooth(0.95, -0.12, out + 0.34 * (rolling(x * 1.7 + 3, z * 1.7) - 0.5));
    return WATER - 0.25 + (1.42 + 0.05 * rolling(x * 0.7, z * 0.7)) * face + 0.35 * (1 - face) * smooth(2.6, 0.7, out);
  };
  const bluff = new Group();
  bluff.add(
    new Mesh(
      ground({ x: [-14, 7], z: [-0.15, -26], steps: [230, 130], high: land }),
      stuff({
        surface: `
  float layers = noise(vec2(vAt.y * 9.0, vAt.z * 0.5 + vAt.x * 0.5)) * 0.6 + noise3(vAt * vec3(3.0, 16.0, 3.0)) * 0.4;
  float flat_ = smoothstep(0.55, 0.85, n.y);
  float high = smoothstep(-1.5, -0.9, vAt.y);
  vec3 cliff = mix(vec3(0.42, 0.25, 0.14), vec3(0.6, 0.46, 0.3), layers);
  vec3 top = mix(vec3(0.17, 0.2, 0.08), vec3(0.36, 0.3, 0.15), noise3(vAt * 2.2)) * (0.5 + 0.5 * noise3(vAt * 13.0) + 0.5 * noise3(vAt * vec3(47.0, 9.0, 31.0)));
  albedo = mix(cliff, mix(vec3(0.55, 0.45, 0.31), top, high), flat_);
  n = bumped(n, layers, 0.02 * (1.0 - flat_));`,
      }),
    ),
  );
  const roll_ = dice(23);
  const tufts = Array.from({ length: 1100 }, () => [roll_() ** 1.6, roll_()] as const);
  bluff.add(grass(9000, (roll) => {
    const [away, aside] = tufts[Math.floor(roll() * tufts.length)]!;
    const z = -0.75 - 6 * away + 0.12 * (roll() - 0.5);
    const x = edge(z) - 0.08 - 3.8 * aside + 0.12 * (roll() - 0.5);
    return { x, y: land(x, z), z };
  }));
  const home = hermitage();
  const trees_ = trees(CYPRESS, [
    { x: -3.4, y: 0, z: -8.6, tall: 2.2 }, { x: -1.9, y: 0, z: -9.4, tall: 2.7 }, { x: -4.9, y: 0, z: -8, tall: 2.5 }, { x: -0.2, y: 0, z: -10.4, tall: 1.7 }, { x: -6.3, y: 0, z: -9.8, tall: 3 },
  ].map((tree) => ({ ...tree, y: land(tree.x, tree.z) - 0.05 })));
  bluff.add(home, trees_);

  const boat = sailboat();
  const [gray, leaper, second] = [whale(), dolphin(), dolphin()];
  const pelicans = flock(7, { y: 1.5, z: -24, wide: 20, size: 0.42, pace: 1.6 });
  const lamps = new SetLamps({
    vessel: VESSELS.rose,
    size: 0.3,
    reach: 2.2,
    power: 1,
    places: inView(WATER, [[0.84, -16], [0.72, -22], [0.93, -13], [0.62, -28], [0.9, -20], [0.8, -26], [0.95, -17], [0.7, -32]]),
    at: ([x, z]) => ({ x, y: WATER, z }),
    moves: ({ x, z }, slot, age, time) => ({ x: x + 0.09 * Math.sin(age * 0.2 + slot * 2.4), y: WATER + 0.03 * Math.sin(time * 0.7 + slot), z }),
  });
  group.add(water.mesh, bluff, boat, gray, leaper, second, pelicans.group, lamps.group);

  /* Along the edge of the bluff, and across its grass. */
  const onHisNight = remembered(34, (i) => {
    const z = -1.6 - 7.4 * (i / 34) ** 1.1;
    const x = edge(z) - 0.12 - (i % 3) * 0.9 * chance(i);
    return { x: x + bluff.position.x, y: land(x, z) + bluff.position.y + 0.02, z: z + bluff.position.z, size: 0.13 };
  });
  let askedAt = -Infinity;
  let time_ = 0;
  let told = false;
  let words: string | undefined;

  return {
    group,
    water,
    facing: { rises: 0.46, sets: 0.045 },
    weather: { cloud: 0.36, fog: [0.0028, 0.01, 1.6], ground: WATER },
    moon: { turned: 0.055, high: 0.34 },
    fit(wide) {
      const upright = wide < 0.8;
      bluff.position.set(upright ? -0.95 : 0.25, upright ? 0.12 : 0.3, upright ? -1.6 : 0);
      home.position.set(-0.75, land(-0.75, -7.4) - 0.02, -7.4);
      home.scale.setScalar(1.5);
      home.rotation.y = 0.12;
      boat.userData["at"] = upright ? { x: 1.1, z: -30 } : { x: 8, z: -30 };
      boat.scale.setScalar(2.4);
      return upright ? 0.19 : 0.09;
    },
    step(now) {
      time_ = now.time;
      const { x, z } = boat.userData["at"] as { x: number; z: number };
      boat.position.set(x + 3 * Math.sin(now.time * 0.011), WATER + 0.05 * Math.sin(now.time * 0.6), z);
      boat.rotation.set(0.05 * Math.sin(now.time * 0.43), 0.3, 0.05 + 0.03 * Math.sin(now.time * 0.57));
      const since = now.still - SHY_AFTER_S;
      const across = now.wide < 0.8 ? [-0.5, 3] : [3.5, 6];
      if (WHALES.includes(now.month)) {
        const { t, nth } = surfacing(since, 24, 5.5);
        leap(gray, t, { x: across[0]! + across[1]! * chance(nth), y: WATER - 0.16, z: -22 - 5 * chance(nth + 4) }, { long: 5.2, reach: 3.2, high: 0.34, facing: -1, rolls: 0.16 });
        leaper.visible = second.visible = false;
      } else {
        gray.visible = false;
        const { t, nth } = surfacing(since, 13, 1.35);
        const at = { x: across[0]! + across[1]! * chance(nth), y: WATER, z: -13 - 3 * chance(nth + 4) };
        leap(leaper, t, at, { long: 1.15, reach: 2.2, high: 0.62, facing: 1 });
        leap(second, t - 0.22, { ...at, x: at.x - 0.7, z: at.z - 0.7 }, { long: 1.05, reach: 2.1, high: 0.55, facing: 1 });
      }
      pelicans.step(now.time, now.day > 0.3);
      if (this.melted!(now) > 0.5 && !told) {
        told = true;
        words = "“All melted into a luminescent sea.” Chapter 14";
      }
    },
    burning: (now, offered): Burning[] => [...lamps.burning(offered, now), ...onHisNight(now)],
    spots(): Record<string, Spot3> {
      return { hermitage: { x: bluff.position.x - 0.5, y: bluff.position.y + home.position.y + 0.85, z: bluff.position.z - 7.2 }, sail: { x: boat.position.x, y: WATER + 3.3, z: boat.position.z } };
    },
    lampStands: (now, offered) => lamps.standing(offered, now).at(-1),
    landing(at): Point | undefined {
      const on = onLevel(at, WATER);
      return on && on.z < -6 && on.x > 2.9 ? [on.x, Math.max(-34, on.z)] : undefined;
    },
    secret() {
      askedAt = time_;
    },
    melted({ still, time, passed }) {
      if (!passed) return 0;
      return Math.max(meltingAt(still), meltingAt(time - askedAt < 60 ? time - askedAt + 14 : 0));
    },
    says() {
      const said = words;
      words = undefined;
      return said;
    },
  };
}
