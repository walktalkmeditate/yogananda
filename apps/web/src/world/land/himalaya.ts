import { type Afloat, Answers, FOUND, type Point } from "@yogananda/core";
import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh } from "three";
import { air } from "../air.ts";
import type { Burning } from "../fire.ts";
import { stuff } from "../stuff.ts";
import { person } from "./boat.ts";
import { chance, SHY_AFTER_S } from "./animals.ts";
import { goldenPalace } from "./gold.ts";
import { ground, snowyRock } from "./ground.ts";
import type { Land, Now, Spot3, Touch } from "./land.ts";
import { remembered } from "./remembered.ts";
import { noise, ridged, rolling } from "./rough.ts";
import { SetLamps } from "./set-lamps.ts";
import { CYPRESS, trees } from "./tree.ts";

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** The great range far off, the wooded ridges before it, and how high each stands at a place. */
const FLOOR = -16;
/** How long ago a still picture was called into, so its lights have come. */
const STILL_SINCE_S = 3;
const ON_HIS_NIGHT = 42;
const range = (x: number, z: number) => {
  const back = smooth(-105, -175, z) * (1 - 0.35 * smooth(-205, -260, z));
  const highest = 0.75 + 0.85 * Math.exp(-(((x - 34) / 22) ** 2)) + 0.62 * Math.exp(-(((x - 82) / 26) ** 2)) + 0.5 * Math.exp(-(((x + 30) / 34) ** 2));
  const [wx, wz] = [x + 12 * rolling(x * 0.03, z * 0.03), z + 12 * rolling(x * 0.03 + 9, z * 0.03)];
  return FLOOR + back * (22 + 36 * highest * ridged(wx * 0.027 + 2.1, wz * 0.027 + 6.3) + 4 * ridged(x * 0.12, z * 0.12 + 9));
};
const ridges = (x: number, z: number) => {
  const first = Math.exp(-(((z + 34) / 9) ** 2)) * (9 + 7 * ridged(x * 0.05 + 3, 1.7) + 0.06 * x);
  const second = Math.exp(-(((z + 62) / 12) ** 2)) * (13.5 + 8 * ridged(x * 0.034 + 8, 4.2) - 0.03 * x);
  return FLOOR + Math.max(first, second) + 1.1 * rolling(x * 0.3, z * 0.3);
};

/** A cave in the cliff at the side: rock bent around a hollow, open toward the visitor. */
function cave(): BufferGeometry {
  const [rows, columns] = [54, 70];
  const [position, index]: number[][] = [[], []];
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= columns; i += 1) {
      const [u, v] = [(i / columns) * 2 - 1, j / rows];
      /* The cliff climbs from the ledge at one side to far above the cave at the other. */
      const tall = 0.12 + 1.35 * smooth(-1, -0.55, u) + 3.4 * smooth(-0.75, 1, u) + 0.5 * (noise(u * 3.1, 2) - 0.5) + 0.22 * (noise(u * 9, 7) - 0.5);
      const [x, y] = [u * 2.7, -0.95 + v * tall];
      const mouth = Math.hypot((x + 0.1) / 1.15, (y + 0.42) / 0.78);
      const hollow = smooth(1.12, 0.45, mouth);
      const rough = 0.62 * (ridged(x * 0.8 + 3, y * 0.8) - 0.4) + 0.2 * (noise(x * 3.3, y * 4.1) - 0.5) + 0.08 * (noise(x * 11, y * 13) - 0.5);
      const back = 1.5 * v ** 1.6 + smooth(-0.7, -1, u) * 1.6;
      position!.push(x + rough * 0.4, y, rough * (1 - 0.5 * hollow) - hollow * 1.25 - back + 0.24 * smooth(1.3, 1.02, mouth) * smooth(0.8, 1.05, mouth));
      if (i && j) {
        const at = j * (columns + 1) + i;
        index!.push(at - columns - 2, at - columns - 1, at, at - columns - 2, at, at - 1);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(new Float32Array((position!.length / 3) * 2), 2));
  shape.setIndex(index!);
  shape.computeVertexNormals();
  return shape;
}

/** In seconds after a lamp is set in the mountain: when the palace begins to gather, how long that takes, and how long it stands. */
const [GATHERS_AFTER, GATHERS, STANDS] = [1.2, 5.5, 8];
const palaceAt = (since: number) => smooth(GATHERS_AFTER, GATHERS_AFTER + GATHERS, since) * (1 - smooth(GATHERS_AFTER + GATHERS + STANDS, GATHERS_AFTER + 2 * GATHERS + STANDS, since));

/** The mountains near Ranikhet. Whoever calls is answered: a light comes on wherever they are touched. */
export function makeHimalaya(): Land {
  const group = new Group();
  const answers = new Answers();
  const far = new Mesh(ground({ x: [-150, 190], z: [-105, -260], steps: [330, 110], high: range }), snowyRock(-3, 5));
  const near = new Mesh(
    ground({ x: [-70, 90], z: [-16, -92], steps: [190, 90], high: ridges }),
    stuff({
      surface: `
  float wood = noise3(vAt * 2.6) * 0.5 + noise3(vAt * 8.0) * 0.5;
  float snow = smoothstep(0.5, 0.8, n.y + 0.5 * (wood - 0.5)) * smoothstep(-12.0, -2.0, vAt.y);
  albedo = mix(vec3(0.045, 0.06, 0.04) * (0.5 + wood), vec3(0.7, 0.74, 0.8), snow * 0.75);
  n = normalize(n + (vec3(noise3(vAt * 6.0), noise3(vAt * 6.0 + 30.0), noise3(vAt * 6.0 + 60.0)) - 0.5) * 0.8);`,
    }),
  );
  const forest = trees(
    { ...CYPRESS, seed: 9, bare: 0.12, crown: 0.17, flat: 0.5, clumps: 17, leaves: 46, leaf: 0.034 },
    Array.from({ length: 70 }, (_, i) => {
      const [x, z] = [-24 + ((i * 7.31) % 60), -25 - ((i * 3.77) % 13)];
      return { x, z, y: ridges(x, z) - 0.2, tall: 2.1 + ((i * 1.7) % 1.5) };
    }),
    "vec3(0.035, 0.055, 0.03)",
  );

  const ledge = new Group();
  const rock = snowyRock(-0.35, 0.3);
  ledge.add(new Mesh(cave(), rock));
  const floor = new Mesh(ground({ x: [-7, 4], z: [4.5, -2.2], steps: [90, 50], high: (x, z) => -0.86 + 0.2 * (rolling(x * 1.3, z * 1.3) - 0.5) - 3.2 * smooth(-1.3, -5.2, x + 0.5 * z - 0.6) }), rock);
  ledge.add(floor);
  const wood = stuff({ surface: "albedo = vec3(0.09, 0.06, 0.04) * (0.5 + noise3(vOwn * 20.0)); glows = EMBER * 2.4 * smoothstep(0.5, 0.8, noise3(vOwn * 9.0 + vec3(0.0, uTime * 0.2, 0.0)));" });
  const hearth = { x: -0.15, y: -0.8, z: 0.25 };
  for (let i = 0; i < 6; i += 1) {
    const log = new Mesh(new CylinderGeometry(0.028, 0.036, 0.5, 7).rotateZ(1.25), wood);
    log.position.set(hearth.x + 0.07 * Math.cos(i * 1.05), hearth.y + 0.08, hearth.z + 0.07 * Math.sin(i * 1.05));
    log.rotation.y = i * 1.05;
    ledge.add(log);
  }
  /* The folded blanket that was kept for someone. */
  const wool = stuff({ surface: "albedo = vec3(0.4, 0.19, 0.11) * (0.6 + 0.5 * step(0.62, fract(vOwn.x * 9.0))) * (0.7 + 0.5 * noise3(vOwn * 40.0));" });
  const seat = { x: 0.62, y: -0.8, z: -0.1 };
  for (let i = 0; i < 3; i += 1) {
    const fold = new Mesh(new BoxGeometry(0.44 - 0.03 * i, 0.05, 0.3), wool);
    fold.position.set(seat.x + 0.012 * i, seat.y + 0.03 + 0.056 * i, seat.z);
    fold.rotation.y = 0.05 * (i - 1);
    ledge.add(fold);
  }

  /* Travelers on the ridge, who come when someone is still. */
  const cloak = stuff({ surface: "albedo = vec3(0.05, 0.04, 0.035);" });
  const travelers = Array.from({ length: 5 }, (_, i) => {
    const one = new Mesh(person(), cloak);
    one.scale.setScalar(i ? 0.92 : 1.04);
    group.add(one);
    return one;
  });
  const palace = goldenPalace();
  const lamps = new SetLamps({
    size: 0.2,
    reach: 1.5,
    power: 1,
    places: () => [[-1.75, 0.5], [0.42, 0.7], [-1.1, 0.95], [1.2, 0.35], [-2.2, 0.95], [-0.55, 1.1], [0.95, 0.95], [-1.4, 0.1]].map(([x = 0, z = 0]) => ({ x, y: -0.82, z })),
    at: ([x, z]) => ({ x, y: -0.82, z }),
  });
  ledge.add(lamps.group);
  group.add(far, near, forest, ledge, palace.points);

  /** Where a line of sight meets the mountains. */
  const meets = ({ eye, x, y }: Touch): Spot3 | undefined => {
    const [dx, dy] = [(x - eye.x) / eye.far, (y - eye.y) / eye.far];
    for (let away = 14; away < 280; away += 0.6 + away * 0.004) {
      const at = { x: eye.x + dx * away, y: eye.y + dy * away, z: eye.far - away };
      const high = at.z > -92 ? ridges(at.x, at.z) : range(at.x, at.z);
      if (at.z < -16 && at.y < high) return { ...at, y: high };
    }
    return undefined;
  };
  let words: string | undefined;
  let called = 0;
  let newest: Afloat | undefined;
  /** Lamps on every slope that can be seen, found once for each shape of window. */
  let onSlopes: { wide: number; lamps: (Spot3 & { size: number })[] } = { wide: 0, lamps: [] };
  const slopes = ({ wide, eye }: Now) => {
    if (onSlopes.wide === wide) return onSlopes.lamps;
    const lamps = Array.from({ length: 90 }, (_, i) => meets({ eye, x: (chance(i + 60) - 0.5) * wide, y: eye.y + 0.44 * chance(i + 3) - 0.1, kind: "tap" }))
      .filter((at) => at !== undefined)
      .slice(0, ON_HIS_NIGHT)
      .map(({ x, y, z }) => ({ x, y: y + 0.006 * -z, z: z + 0.5, size: 0.0085 * -z }));
    onSlopes = { wide, lamps };
    return lamps;
  };
  const onHisNight = (now: Now): Burning[] => (now.feast ? remembered(slopes(now).length, (i) => slopes(now)[i]!)(now) : []);
  const walk = (now: Now): Burning[] => {
    const since = now.still - SHY_AFTER_S;
    const lights: Burning[] = [];
    travelers.forEach((one, i) => {
      one.visible = since > 0 && now.still < Infinity;
      if (!one.visible) return;
      const along = ((since * 0.42 - i * 1.5) % 46) / 46;
      const x = 24 - along * 46;
      const z = -33.4;
      const y = ridges(x, z);
      one.position.set(x, y + 0.05 * Math.abs(Math.sin(now.time * 3 + i)), z);
      one.rotation.z = 0.05 * Math.sin(now.time * 3 + i);
      one.visible = along > 0;
      if (one.visible && i % 2 === 0 && now.day < 0.4) lights.push({ x: x - 0.35, y: y + 0.55, z: z + 0.1, size: 0.3, lean: 0, height: 1, lit: 1, seed: i, reach: 1.6, power: 0.7 });
    });
    return lights;
  };

  return {
    group,
    facing: { rises: 0.2, sets: -0.2 },
    weather: { cloud: 0.3, fog: [0.0016, 0.016, 7], ground: FLOOR + 2 },
    moon: { turned: 0.01, high: 0.35 },
    snow: true,
    fit(wide) {
      const upright = wide < 0.8;
      ledge.position.set(upright ? 0.98 : 1.72 + 0.4 * (wide - 1.6), upright ? -0.02 : -0.06, upright ? -4.6 : -3.4);
      ledge.scale.setScalar(upright ? 0.5 : 0.6);
      palace.points.position.set(upright ? 0.2 : 1.7, upright ? 2.6 : 0.2, -26);
      palace.points.scale.setScalar(upright ? 2 : 3.9);
      return upright ? 0.12 : -0.02;
    },
    burning(now, offered): Burning[] {
      newest = offered.at(-1);
      palace.form(newest && now.passed ? palaceAt(newest.age) : 0);
      const { x, y, z } = this.blaze!();
      const s = ledge.scale.x;
      const fire: Burning[] = [
        { x, y: y - 0.1 * s, z, size: 0.5 * s, lean: 0.14 * Math.sin(now.time * 1.1), height: 1, lit: 1, seed: 17, reach: 1.7, power: 1.05 },
        { x: x + 0.13 * s, y: y - 0.1 * s, z: z + 0.03, size: 0.36 * s, lean: -0.12, height: 1, lit: 0.95, seed: 31 },
        { x: x - 0.14 * s, y: y - 0.1 * s, z: z + 0.03, size: 0.32 * s, lean: 0.16, height: 1, lit: 0.9, seed: 47 },
      ];
      const called_ = answers.at(air.uTime.value + (now.passed ? 0 : STILL_SINCE_S)).map(({ at: [ax, az], bright, since }, i): Burning => {
        const high = az > -92 ? ridges(ax, az) : range(ax, az);
        const away = 2 - az;
        return { x: ax, y: high + 0.004 * away, z: az + 0.5, size: 0.0105 * away * (1 + 0.6 * Math.exp(-since * 2)), lean: 0, height: 1, lit: bright * (1 + 0.8 * Math.exp(-since * 1.6)), seed: i * 11 + 5, reach: 0.075 * away, power: 1.5 };
      });
      const set = lamps.burning(offered, now).map((one): Burning => ({ ...one, x: ledge.position.x + one.x * s, y: ledge.position.y + one.y * s, z: ledge.position.z + one.z * s, size: one.size * s }));
      return [...fire, ...set, ...called_, ...walk(now), ...onHisNight(now)];
    },
    blaze: () => ({ x: ledge.position.x + hearth.x * ledge.scale.x, y: ledge.position.y + (hearth.y + 0.16) * ledge.scale.x, z: ledge.position.z + hearth.z * ledge.scale.x }),
    spots(): Record<string, Spot3> {
      const at = (spot: Spot3, up: number) => ({ x: ledge.position.x + spot.x * ledge.scale.x, y: ledge.position.y + (spot.y + up) * ledge.scale.x, z: ledge.position.z + spot.z * ledge.scale.x });
      return { fire: at(hearth, 0.85), blanket: at(seat, 0.3) };
    },
    lampStands(now, offered) {
      const at = lamps.standing(offered, now).at(-1);
      return at && { x: ledge.position.x + at.x * ledge.scale.x, y: ledge.position.y + at.y * ledge.scale.x, z: ledge.position.z + at.z * ledge.scale.x };
    },
    landing({ eye, x, y }): Point | undefined {
      const s = ledge.scale.x;
      const level = ledge.position.y - 0.82 * s;
      const down = (level - eye.y) / (y - eye.y);
      if (!(down > 0)) return undefined;
      const [ax, az] = [(eye.x + (x - eye.x) * down - ledge.position.x) / s, (eye.far * (1 - down) - ledge.position.z) / s];
      return [Math.min(2, Math.max(-2.4, ax)), Math.min(1.3, Math.max(-0.4, az))];
    },
    touch(at) {
      if (at.kind !== "tap" && at.kind !== "down") return false;
      const there = meets(at);
      if (!there) return false;
      answers.call([there.x, there.z], air.uTime.value);
      navigator.vibrate?.(6);
      if (called === 0) words = FOUND.babaji;
      called += 1;
      return false;
    },
    secret() {
      const there = [[12, -36], [30, -60], [44, -150], [2, -58]][called % 4] as Point;
      answers.call(there, air.uTime.value);
      if (called === 0) words = FOUND.babaji;
      called += 1;
    },
    says() {
      const said = words;
      words = undefined;
      return said;
    },
  };
}
