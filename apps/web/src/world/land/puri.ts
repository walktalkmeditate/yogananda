import { type Afloat, Cobra, FOUND, type Point } from "@yogananda/core";
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Line, Matrix4, Mesh, PlaneGeometry, ShaderMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { air, FIRES } from "../air.ts";
import type { Burning } from "../fire.ts";
import shared from "../glsl/air.glsl?raw";
import { stuff } from "../stuff.ts";
import { Water } from "../water.ts";
import { chance, flock, SHY_AFTER_S } from "./animals.ts";
import { hull, planks } from "./boat.ts";
import { ground } from "./ground.ts";
import type { Land, Now, Spot3 } from "./land.ts";
import { palms } from "./palm.ts";
import { remembered } from "./remembered.ts";
import { rolling } from "./rough.ts";
import { surf } from "./surf.ts";

const WATER = -0.95;
const CRABS = 6;
/** Olive ridley turtles come ashore here from November to May. */
const TURTLES = [11, 12, 1, 2, 3, 4, 5];
const STARS_AT = -58;
const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** How far out to sea a place is from where the waves stop. The coast runs off to the right and away. */
const LEANS = 0.55;
const outAt = (x: number, z: number) => (-4.3 - LEANS * x + 0.45 * Math.sin(x * 0.45 + 1) - z) / Math.hypot(1, LEANS);
const OUT_GLSL = `(-4.3 - ${LEANS} * vAt.x + 0.45 * sin(vAt.x * 0.45 + 1.0) - vAt.z) / ${Math.hypot(1, LEANS).toFixed(4)}`;
const sandAt = (x: number, z: number) => {
  const inland = -outAt(x, z);
  const dunes = 0.26 * smooth(1.2, 3.6, x) * smooth(0.3, 1.5, inland) * (0.7 + 0.6 * rolling(x * 0.8, z * 0.8));
  return WATER + 0.2 * smooth(-0.5, 3.4, inland) - 0.5 * smooth(0, -4, inland) + dunes + 0.03 * (rolling(x * 1.1, z * 1.1) - 0.5) * smooth(0.4, 2, inland);
};

/** The cobra of the story: a thin body that stands up out of the sand, and a hood it can spread. */
function makeCobra(): { mesh: Mesh; pose(up: number, hood: number, sways: number): void } {
  const [steps, around] = [46, 10];
  const position = new Float32Array((steps + 1) * (around + 1) * 3);
  const uv = new Float32Array((steps + 1) * (around + 1) * 2);
  const index: number[] = [];
  for (let i = 1; i <= steps; i += 1) for (let j = 1; j <= around; j += 1) {
    const at = i * (around + 1) + j;
    index.push(at - around - 2, at - 1, at, at - around - 2, at, at - around - 1);
  }
  for (let i = 0; i <= steps; i += 1) for (let j = 0; j <= around; j += 1) uv.set([i / steps, j / around], (i * (around + 1) + j) * 2);
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  const skin = stuff({
    bothSides: true,
    surface: `
  float scales = 0.86 + 0.2 * step(0.5, fract(vUv.x * 150.0 + step(0.5, fract(vUv.y * 24.0)) * 0.5));
  float bands = smoothstep(0.35, 0.65, abs(fract(vUv.x * 11.0) - 0.5) * 2.0);
  albedo = mix(vec3(0.1, 0.075, 0.045), vec3(0.32, 0.25, 0.14), bands * 0.6 + 0.4 * step(0.0, n.z)) * scales;
  vec2 mark = vec2(vUv.y - 0.25, (vUv.x - 0.86) * 5.0) * 7.0;
  albedo = mix(albedo, vec3(0.7, 0.62, 0.42), smoothstep(0.28, 0.12, abs(length(mark) - 0.55)) * step(0.0, n.z) * 0.8);
  gloss = 0.35;`,
  });
  const mesh = new Mesh(shape, skin);
  mesh.frustumCulled = false;
  return {
    mesh,
    pose(up, hood, sways) {
      const at = shape.getAttribute("position") as Float32BufferAttribute;
      const stands = 0.62 * up;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const raised = smooth(0.5, 0.96, t);
        const lying = 1 - smooth(0.42, 0.62, t);
        const y = 0.045 + stands * raised;
        const x = (t - 0.55) * 1.5 * lying + 0.22 * Math.sin(t * 15 + sways * 0.6) * lying + 0.1 * Math.sin(sways) * raised * up + (1 - up) * (t - 0.55) * 1.4 * (1 - lying);
        const z = 0.16 * Math.cos(t * 13) * lying + 0.12 * raised * up + 0.15 * up * smooth(0.93, 1, t);
        const body = 0.042 * Math.min(1, 0.25 + t * 4) * (1 - 0.3 * smooth(0.9, 1, t));
        const flare = 0.135 * hood * Math.exp(-(((t - 0.85) / 0.075) ** 2));
        for (let j = 0; j <= around; j += 1) {
          const turn = (j / around) * 2 * Math.PI;
          at.setXYZ(i * (around + 1) + j, x + Math.cos(turn) * (body + flare), y + Math.sin(turn) * body * lying, z + Math.sin(turn) * body * (1 - lying * 0.4));
        }
      }
      at.needsUpdate = true;
      shape.computeVertexNormals();
    },
  };
}

/** The hermitage by the sea: an arcade below, a balcony over it, and a door that was left unlocked. */
function house(): Group {
  const home = new Group();
  const plaster = stuff({ surface: "float stains = noise(vec2(vAt.x * 9.0, vAt.y * 2.0)) * 0.6 + noise(vAt.xy * 26.0) * 0.4; albedo = vec3(0.74, 0.64, 0.48) * (0.5 + 0.6 * stains);" });
  const tiles = stuff({ surface: "albedo = vec3(0.42, 0.18, 0.09) * (0.55 + 0.5 * step(0.4, fract(vOwn.x * 26.0))) * (0.7 + 0.5 * noise3(vOwn * 9.0));" });
  /* A wall with arched openings: how many, how wide and tall each is within its bay, and which of them has a lamp behind it. */
  const arches = (many: number, wide: number, tall: number, lamp: number, shutters: boolean) =>
    stuff({
      surface: `
  float bay = floor(vUv.x * ${many.toFixed(1)});
  vec2 w = vec2(fract(vUv.x * ${many.toFixed(1)}) - 0.5, vUv.y);
  float rise = ${tall.toFixed(2)} + 0.17 * sqrt(max(0.0, 1.0 - sq(w.x / ${wide.toFixed(2)})));
  float hole = smoothstep(0.01, -0.01, max(abs(w.x) - ${wide.toFixed(2)}, w.y - rise)) * step(${shutters ? "0.2" : "0.0"}, w.y);
  float rim = smoothstep(0.05, 0.03, max(abs(w.x) - ${wide.toFixed(2)}, w.y - rise)) - hole;
  float stains = noise(vec2(vAt.x * 9.0, vAt.y * 2.0)) * 0.6 + noise(vAt.xy * 26.0) * 0.4;
  vec3 wall = vec3(0.74, 0.64, 0.48) * (0.5 + 0.6 * stains) * (1.0 + 0.25 * rim);
  float slats = 0.55 + 0.45 * step(0.4, fract(vUv.y * 22.0));
  vec3 inside = ${shutters ? "vec3(0.09, 0.2, 0.2) * slats" : "vec3(0.05, 0.035, 0.02) + vec3(0.12, 0.09, 0.05) * smoothstep(0.1, 0.0, w.y)"};
  albedo = mix(wall, inside, hole);
  float lit = exp(-sq((bay - ${lamp.toFixed(1)}) * ${shutters ? "3.0" : "0.8"})) * ${shutters ? "slats" : "(1.0 - 0.6 * smoothstep(0.1, 0.75, length(w - vec2(0.0, 0.4))))"};
  glows = mix(FIRE, CORE, 0.35) * hole * lit * uLamps * (1.0 - smoothstep(0.4, 0.8, uDay)) * 1.2;`,
    });
  const block = (wide: number, tall: number, deep: number, x: number, y: number, z: number, of = plaster) => {
    const walls = new Mesh(new BoxGeometry(wide, tall, deep), of);
    walls.position.set(x, y + tall / 2, z);
    home.add(walls);
    return walls;
  };
  const front = (wide: number, tall: number, x: number, y: number, z: number, of: ShaderMaterial) => {
    const face = new Mesh(new PlaneGeometry(wide, tall), of);
    face.position.set(x, y + tall / 2, z);
    home.add(face);
  };
  block(2.6, 0.82, 1.4, 0, -0.1, 0);
  front(2.6, 0.72, 0, 0, 0.702, arches(5, 0.34, 0.52, 3, false));
  block(1.7, 0.66, 1, -0.35, 0.76, -0.12);
  front(1.7, 0.66, -0.35, 0.76, 0.382, arches(4, 0.2, 0.55, 1, true));
  block(2.74, 0.05, 1.56, 0, 0.71, 0.02);
  for (let i = 0; i < 25; i += 1) block(0.026, 0.13, 0.026, -1.3 + i * 0.108, 0.76, 0.76);
  block(2.66, 0.028, 0.045, 0, 0.88, 0.76);
  const roof = block(1.86, 0.05, 0.82, -0.35, 1.42, 0.22, tiles);
  roof.rotation.x = 0.3;
  const rear = block(1.86, 0.05, 0.82, -0.35, 1.42, -0.5, tiles);
  rear.rotation.x = -0.3;
  return home;
}

/** A small red crab, half a unit wide. */
function crab(): BufferGeometry {
  const parts = [new IcosahedronGeometry(0.13, 2).scale(1.25, 0.55, 0.85).translate(0, 0.13, 0)];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) parts.push(new IcosahedronGeometry(0.1, 0).scale(1, 0.14, 0.16).rotateZ(side * -0.6).rotateY(side * (0.5 - i * 0.34)).translate(side * 0.2, 0.08, 0.06 - i * 0.05));
    parts.push(new IcosahedronGeometry(0.055, 1).scale(1.3, 0.8, 0.8).translate(side * 0.17, 0.16, 0.13));
  }
  return mergeGeometries(parts);
}

/** Stars this visitor has set, and a thread of light from each to the one before it. */
function ownStars(): { group: Group; set(places: Spot3[]): void } {
  const group = new Group();
  const thread = new Line(
    new BufferGeometry(),
    new ShaderMaterial({ defines: { FIRES }, uniforms: air, vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `${shared}\nvoid main() { gl_FragColor = vec4(mix(FIRE, vec3(1.0), 0.6) * 0.5, 0.42); }`, transparent: true, depthWrite: false }),
  );
  thread.frustumCulled = false;
  group.add(thread);
  return {
    group,
    set(places) {
      thread.visible = places.length > 1;
      if (thread.visible) thread.geometry.setAttribute("position", new Float32BufferAttribute(places.flatMap(({ x, y, z }) => [x, y, z]), 3));
    },
  };
}

/** The beach at Puri, on the Bay of Bengal. Something in the sand will come up for whoever taps it. */
export function makePuri(): Land {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 3.4, steep: 0.055, toward: 0.4 }, deep: "#0a2a33", shallow: "#3f8a86", ...surf({ out: OUT_GLSL, along: "vAt.x", apart: 3.6, reach: 13 }) });
  const sand = new Mesh(
    ground({ x: [-14, 24], z: [-0.8, -22], steps: [190, 130], high: sandAt }),
    stuff({
      surface: `
  float ripples = 0.5 + 0.5 * sin(vAt.z * 26.0 + 3.0 * noise(vAt.xz * 1.6) + vAt.x * 3.0);
  float wet = smoothstep(0.075, 0.0, vAt.y + 0.95 - 0.03 * sin(uTime * 0.53 + vAt.x * 0.3));
  albedo = mix(vec3(0.62, 0.49, 0.32) * (0.72 + 0.3 * noise3(vAt * 40.0)) * (0.9 + 0.14 * ripples), vec3(0.24, 0.18, 0.12), wet);
  n = bumped(n, ripples * (1.0 - wet) * 0.6 + noise3(vAt * 60.0) * 0.4, 0.01);
  gloss = 0.7 * wet;`,
    }),
  );
  const home = house();
  const grove = palms([{ x: -1.7, y: -0.05, z: -0.9, tall: 2.9 }, { x: 1.75, y: 0, z: -0.8, tall: 2.6 }, { x: 2.4, y: 0, z: -1.5, tall: 3.2 }]);
  const yard = new Group();
  yard.add(home, grove);
  const beached = new Mesh(hull(1.15, 0.3, 0.15, 1.3), planks("vec3(0.24, 0.14, 0.08)"));
  const cobra = new Cobra();
  const { mesh: snake, pose } = makeCobra();
  const mound = new Mesh(new IcosahedronGeometry(0.17, 3).scale(1.5, 0.34, 1), sand.material);
  const crabs = new InstancedMesh(crab(), stuff({ surface: "albedo = vec3(0.62, 0.13, 0.04) * (0.7 + 0.4 * noise3(vOwn * 30.0)); gloss = 0.3;" }), CRABS);
  crabs.frustumCulled = false;
  const stars = ownStars();
  const birds = flock(6, { y: 2.6, z: -22, wide: 18, size: 0.26, pace: 1.2 });

  /* A turtle, which comes up the sand at night when someone is still. */
  const shell = stuff({ surface: "vec2 plate = abs(fract(vOwn.xz * 5.5) - 0.5); albedo = vec3(0.12, 0.13, 0.08) * (0.6 + 0.7 * smoothstep(0.42, 0.2, max(plate.x, plate.y))); gloss = 0.35;" });
  const turtle = new Group();
  const back = new Mesh(new IcosahedronGeometry(0.24, 3).scale(1.15, 0.5, 0.92), shell);
  back.position.y = 0.09;
  const head = new Mesh(new IcosahedronGeometry(0.06, 2), shell);
  head.position.set(0.32, 0.1, 0);
  const flippers = [[0.17, 0.2], [0.17, -0.2], [-0.19, 0.16], [-0.19, -0.16]].map(([x = 0, z = 0]) => {
    const one = new Mesh(new IcosahedronGeometry(0.1, 2).scale(0.65, 0.18, 1.25), shell);
    one.position.set(x, 0.05, z);
    turtle.add(one);
    return one;
  });
  turtle.add(back, head);
  group.add(water.mesh, sand, yard, beached, snake, mound, crabs, stars.group, birds.group, turtle);
  /* A line of lamps where the waves stop. */
  const onHisNight = remembered(36, (i) => {
    const x = -4 + 0.27 * i;
    const z = -4.3 - LEANS * x + 0.45 * Math.sin(x * 0.45 + 1) + 0.55 + 0.35 * chance(i);
    return { x, y: sandAt(x, z) + 0.01, z, size: 0.13 };
  });
  let nest = { x: 1.3, z: -2.5 };
  let words: string | undefined;
  let rose = 0;

  /** Where in the sky a lamp hangs: where it was let go, or right of his picture, or on a phone anywhere over it. */
  const starAt = ({ where, slot }: Afloat, { wide, eye }: Now): Spot3 => {
    const across = wide < 0.8 ? 1.7 * chance(slot + 1) - 0.85 : 0.1 + 0.8 * chance(slot + 1);
    const [x, y] = where ?? [(across * wide) / 2, 0.22 + 0.2 * chance(slot + 21)];
    const reach = 1 - STARS_AT / eye.far;
    return { x: Math.max(-0.46 * wide, Math.min(0.46 * wide, x)) * reach, y: eye.y + (y - eye.y) * reach, z: STARS_AT };
  };

  return {
    group,
    water,
    facing: { rises: 0.04, sets: 0.44 },
    weather: { cloud: 0.34, fog: [0.004, 0.012, 1], ground: WATER },
    moon: { turned: 0.07, high: 0.33 },
    fit(wide) {
      const upright = wide < 0.8;
      const [x, z] = upright ? [0.85, -4.6] : [2.75, -5.4];
      yard.position.set(x, sandAt(x, z + 0.6) + 0.02, z);
      yard.scale.setScalar(upright ? 0.42 : 0.56);
      yard.rotation.y = -0.3;
      nest = upright ? { x: 0.48, z: -1.9 } : { x: 1.3, z: -2.5 };
      const [bx, bz] = upright ? [-0.35, -3.9] : [0.75, -4.15];
      snake.scale.setScalar(upright ? 0.62 : 1);
      beached.position.set(bx, sandAt(bx, bz) - 0.02, bz);
      beached.rotation.set(0.2, 0.42, 0.03);
      return upright ? 0.17 : 0.1;
    },
    step(now) {
      cobra.step(now.passed);
      const y = sandAt(nest.x, nest.z);
      snake.visible = cobra.isHere;
      mound.position.set(nest.x, y - 0.02, nest.z);
      if (cobra.isHere) {
        if (now.passed) pose(cobra.up, cobra.hood, now.time * (cobra.isCharmed ? 0.8 : 2.1));
        else pose(1, 1, 0);
        const slides = smooth(0, 1, cobra.gone);
        snake.position.set(nest.x + slides * 3.4, y - 0.05 * smooth(0.6, 1, slides), nest.z + slides * 0.7);
        if (cobra.gone > 0.3 && rose === 1) {
          rose = 2;
          words = FOUND["sri-yukteswar"];
        }
      }
      const since = now.still - SHY_AFTER_S;
      turtle.visible = since > 0 && now.day < 0.3 && now.still < Infinity && TURTLES.includes(now.month);
      if (turtle.visible) {
        const along = Math.min(1, since / 70);
        const x = (now.wide < 0.8 ? 0.1 : 1.9) - 0.3 * along;
        let z = -9;
        while (outAt(x, z) > -0.1 - 1.7 * along) z += 0.05;
        turtle.position.set(x, sandAt(x, z), z);
        turtle.rotation.y = -Math.PI / 2 - 0.15;
        flippers.forEach((one, i) => (one.rotation.y = 0.5 * Math.sin(now.time * 1.7 + (i % 2) * Math.PI + (i > 1 ? 1 : 0)) * (along < 1 ? 1 : 0)));
      }
      birds.step(now.time, now.day > 0.3);
      /* By day it is crabs that come out, and run from one place to another. */
      crabs.visible = since > 0 && now.day > 0.4 && now.still < Infinity;
      if (crabs.visible) {
        for (let i = 0; i < CRABS; i += 1) {
          const goes = now.time * (0.2 + 0.1 * chance(i)) + chance(i + 9) * 9;
          const [turn, t] = [Math.floor(goes), smooth(0, 0.24, goes % 1)];
          const place = (k: number): [number, number] => [nest.x - 0.9 + 1.9 * chance(k * 7 + i), nest.z - 0.5 + 0.8 * chance(k * 5 + i + 31)];
          const [[ax, az], [zx, zz]] = [place(turn), place(turn + 1)];
          const [x, z] = [ax + (zx - ax) * t, az + (zz - az) * t];
          const out = smooth(0, 1.2, since - i * 0.8);
          crabs.setMatrixAt(i, new Matrix4().makeScale(0.17, 0.17, 0.17).setPosition(x, sandAt(x, z) - 0.05 * (1 - out), z));
        }
        crabs.instanceMatrix.needsUpdate = true;
      }
    },
    burning(now, offered): Burning[] {
      const places = offered.map((lamp) => starAt(lamp, now));
      stars.set(places);
      const shine = places.map(({ x, y, z }, i): Burning => ({ x, y: y - 0.4, z, size: 0.62 * (1 + 1.2 * Math.exp(-(offered[i]?.age ?? 9))), lean: 0, height: 1, lit: Math.min(1, offered[i]?.age ?? 1), seed: i * 3 }));
      /* Fishermen's lanterns, out at sea after dark. */
      const boats = now.day < 0.3 ? [0, 1, 2, 3].map((i): Burning => ({ x: -4 + i * 9 + Math.sin(now.time * 0.02 + i) * 2, y: WATER + 0.5 + 0.08 * Math.sin(now.time * 0.7 + i), z: -46 - 6 * (i % 2), size: 0.7, lean: 0, height: 1, lit: 0.9, seed: i * 9 })) : [];
      return [...shine, ...boats, ...onHisNight(now)];
    },
    spots(): Record<string, Spot3> {
      yard.updateMatrixWorld();
      const door = home.localToWorld(home.position.clone().set(0.52, 0.95, 0.8));
      return { door: { x: door.x, y: door.y, z: door.z }, sand: { x: nest.x, y: sandAt(nest.x, nest.z) + (cobra.isHere ? 0.95 : 0.28), z: nest.z } };
    },
    lampStands(now, offered) {
      const last = offered.at(-1);
      const at = last && starAt(last, now);
      return at && { ...at, y: at.y - 2.4 };
    },
    landing: ({ x, y }): Point | undefined => (y > 0.1 ? [x, y] : undefined),
    touch(at) {
      if (at.kind === "move" || at.kind === "up") return false;
      if (cobra.isHere) cobra.clap();
      else {
        const reach = at.eye.far / (at.eye.far - nest.z);
        const [x, y] = [at.eye.x + (nest.x - at.eye.x) * reach, at.eye.y + (sandAt(nest.x, nest.z) - at.eye.y) * reach];
        if (Math.hypot(x - at.x, y - at.y) > 0.16) return false;
        this.secret!();
      }
      return false;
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
}
