import { BufferGeometry, CircleGeometry, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, type ShaderMaterial, SphereGeometry, TorusGeometry } from "three";
import { metal, oil, turned } from "./brass.ts";
import { noise } from "./land/dice.ts";
import { stuff } from "./stuff.ts";

/** What holds a flame. The flame stands at 0 and is a unit tall, and the vessel stands on `foot`, or hangs from above. */
export interface Vessel {
  group: Group;
  foot: number;
  /** Tips it, if it hangs. */
  swing?(turn: number): void;
}

/** `rough` is how far its grain stands out. What is seen from near at a small size needs less of it. */
const clay = (color = "vec3(0.42, 0.2, 0.11)", rough = 0.0007): ShaderMaterial =>
  stuff({
    bothSides: true,
    surface: `
  float worn = noise3(vOwn * 8.0) * 0.55 + noise3(vOwn * 30.0) * 0.45;
  albedo = ${color} * (0.45 + 0.8 * worn);
  n = bumped(n, noise3(vOwn * 90.0), ${rough.toFixed(6)});`,
  });

const pool = (wide: number, high: number): Mesh => {
  const top = new Mesh(new CircleGeometry(wide, 36).rotateX(-Math.PI / 2), oil());
  top.position.y = high;
  return top;
};

const of = (foot: number, ...parts: (Mesh | Group)[]): Vessel => {
  const group = new Group();
  group.add(...parts);
  return { group, foot };
};

/** A small clay cup, as are lit by the thousand. */
export const clayCup = (rough?: number): Vessel =>
  of(-0.33, new Mesh(turned([[0, -0.33], [0.24, -0.33], [0.3, -0.26], [0.39, -0.12], [0.43, 0], [0.44, 0.012], [0.42, 0.016], [0.36, -0.1], [0.2, -0.2], [0, -0.21]], 40), clay(undefined, rough)), pool(0.4, -0.03));

/** The lamp of Galilee in the time of Jesus: a closed round body, a hole in its top for oil, and the wick at the end of a spout. */
const spouted = (): Vessel => {
  const earth = clay("vec3(0.46, 0.29, 0.17)");
  const body = new Mesh(turned([[0, -0.34], [0.2, -0.34], [0.33, -0.27], [0.4, -0.17], [0.34, -0.07], [0.2, -0.03], [0.12, -0.022], [0.1, -0.035], [0.1, -0.08], [0, -0.1]]), earth);
  body.position.x = 0.44;
  const spout = new Mesh(new CylinderGeometry(0.085, 0.16, 0.42, 20, 1).rotateZ(1.27).translate(0.18, -0.13, 0), earth);
  const mouth = new Mesh(new SphereGeometry(0.092, 18, 14), earth);
  mouth.position.set(-0.01, -0.075, 0);
  const handle = new Mesh(new TorusGeometry(0.085, 0.03, 10, 24), earth);
  handle.position.set(0.87, -0.12, 0);
  const wick = new Mesh(new SphereGeometry(0.045, 12, 10), stuff({ surface: "albedo = vec3(0.03, 0.02, 0.015);" }));
  wick.position.set(-0.01, 0.0, 0);
  return of(-0.34, body, spout, mouth, handle, wick);
};

/** A stone from the mountain, hollowed for oil, with a little snow still on it. */
const stone = (): Vessel => {
  const rock = new IcosahedronGeometry(1, 14);
  const at = rock.getAttribute("position");
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const rough = 0.86 + 0.34 * noise(x * 2.1 + 5, z * 2.1 + y * 1.7) + 0.1 * noise(x * 6, y * 6 + z * 5);
    const out = Math.hypot(x, z);
    const [wide, deep] = [0.62 * rough, 0.5 * rough];
    const hollow = y > 0 ? Math.max(0, 1 - (out / 0.62) ** 2) * 0.5 : 0;
    at.setXYZ(i, x * wide, Math.max(-0.34, Math.min(y, 0.22) * 0.75 - 0.08 - hollow * 0.24), z * deep);
  }
  rock.computeVertexNormals();
  const mountain = stuff({
    surface: `
  float broken = noise3(vOwn * 9.0) * 0.55 + noise3(vOwn * 34.0) * 0.45;
  float snow = smoothstep(0.62, 0.86, n.y + 0.35 * (broken - 0.5)) * smoothstep(0.36, 0.5, length(vOwn.xz) + 0.1 * broken);
  albedo = mix(vec3(0.2, 0.18, 0.17) * (0.4 + 0.95 * broken), vec3(0.85, 0.88, 0.94), snow);
  n = bumped(n, broken, 0.003 * (1.0 - snow));`,
  });
  return of(-0.34, new Mesh(rock, mountain), pool(0.31, -0.045));
};

/** A brass lamp on a turned stem, as it stands before an altar in Bengal. */
const standing = (): Vessel =>
  of(
    -1.34,
    new Mesh(
      turned([[0, -1.34], [0.44, -1.34], [0.46, -1.3], [0.42, -1.24], [0.26, -1.14], [0.12, -1.02], [0.07, -0.9], [0.075, -0.82], [0.12, -0.77], [0.07, -0.72], [0.06, -0.68], [0.15, -0.62], [0.06, -0.56], [0.05, -0.44], [0.055, -0.34], [0.13, -0.28], [0.07, -0.23], [0.14, -0.19], [0.32, -0.1], [0.42, 0], [0.45, 0.012], [0.445, 0.03], [0.41, 0.02], [0.3, -0.06], [0, -0.08]]),
      metal(),
    ),
    pool(0.4, -0.02),
  );

/** A brass lamp hung on three chains from one, the way lamps hang in the temples of Orissa. */
const hanging = (): Vessel => {
  const brass = metal();
  const swings = new Group();
  const bowl = new Mesh(turned([[0, -0.62], [0.035, -0.6], [0.02, -0.52], [0.075, -0.43], [0.07, -0.38], [0.2, -0.31], [0.38, -0.17], [0.46, -0.02], [0.5, 0.01], [0.49, 0.035], [0.45, 0.02], [0.35, -0.12], [0, -0.16]]), brass);
  swings.add(bowl, pool(0.44, -0.02));
  const ring = 1.72;
  const link = new TorusGeometry(0.026, 0.0085, 6, 12).scale(0.8, 1.5, 1);
  const chain = (from: [number, number, number], to: [number, number, number]) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    const many = Math.max(1, Math.round(long / 0.06));
    for (let i = 0; i <= many; i += 1) {
      const t = i / many;
      const one = new Mesh(link, brass);
      one.position.set(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t);
      one.rotation.set(0, i % 2 ? Math.PI / 2 : 0, Math.atan2(from[0] - to[0], to[1] - from[1]));
      swings.add(one);
    }
  };
  for (const turn of [Math.PI / 6, (5 * Math.PI) / 6, (3 * Math.PI) / 2]) chain([Math.cos(turn) * 0.46, 0.02, Math.sin(turn) * 0.46], [0, ring, 0]);
  chain([0, ring, 0], [0, 7.5, 0]);
  const top = 7.5;
  swings.position.y = top;
  swings.children.forEach((part) => (part.position.y -= top));
  const vessel = of(-0.62, swings);
  return { ...vessel, swing: (turn) => (swings.rotation.z = turn) };
};

/** One petal of alabaster, curved like a hand. */
function petalShape(long: number, wide: number, cups: number): BufferGeometry {
  const shape = new BufferGeometry();
  const [rows, columns] = [12, 8];
  const [position, uv, index]: number[][] = [[], [], []];
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows;
    const half = wide * Math.sin(Math.PI * (0.1 + 0.9 * t) ** 0.8) ** 0.8;
    for (let j = 0; j <= columns; j += 1) {
      const s = (j / columns) * 2 - 1;
      position!.push(s * half, long * (t - 0.16 * t * t), cups * (t ** 1.7 - 0.55 * s * s * half * 3));
      uv!.push(j / columns, t);
      if (i && j) {
        const at = i * (columns + 1) + j;
        index!.push(at - columns - 2, at - columns - 1, at, at - columns - 2, at, at - 1);
      }
    }
  }
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  shape.computeVertexNormals();
  return shape;
}

/** An open lotus of thin alabaster, so the flame shines through its petals. */
const lotus = (): Vessel => {
  const alabaster = stuff({
    bothSides: true,
    surface: `
  float vein = 0.84 + 0.2 * noise(vec2(vUv.x * 26.0, vUv.y * 2.4));
  albedo = vec3(0.76, 0.68, 0.58) * vein;
  gloss = 0.22;
  glows = lightThrough(albedo, n, vAt) * (0.42 + 0.75 * vUv.y);`,
  });
  const flower = new Group();
  for (const [many, tilt, long, wide, off] of [[9, 1.12, 0.62, 0.19, 0], [9, 0.72, 0.56, 0.17, 0.35], [7, 0.36, 0.46, 0.15, 0.1]] as const) {
    const shape = petalShape(long, wide, 0.12);
    for (let i = 0; i < many; i += 1) {
      const holder = new Group();
      const one = new Mesh(shape, alabaster);
      one.rotation.x = tilt;
      one.position.z = 0.13;
      holder.add(one);
      holder.rotation.y = ((i + off) / many) * 2 * Math.PI;
      holder.position.y = -0.32;
      flower.add(holder);
    }
  }
  return of(-0.34, flower, pool(0.17, -0.06));
};

/** A boat folded from a leaf, with marigolds in it, as are set on the Ganges at dusk. */
const leafBoat = (): Vessel => {
  const leaf = new Mesh(new CylinderGeometry(0.62, 0.3, 0.3, 11, 1, true).translate(0, -0.2, 0), stuff({ bothSides: true, surface: "albedo = vec3(0.1, 0.14, 0.04) * (0.55 + 0.8 * noise3(vOwn * 9.0)); glows = lightThrough(albedo, n, vAt) * 0.7;" }));
  const orange = stuff({ surface: "albedo = vec3(0.85, 0.34, 0.03) * (0.55 + 0.7 * noise3(vOwn * 26.0)); glows = lightThrough(albedo, n, vAt) * 0.4;" });
  const heads = Array.from({ length: 9 }, (_, i) => {
    const head = new Mesh(new IcosahedronGeometry(0.15, 2).scale(1, 0.72, 1), orange);
    head.position.set(0.4 * Math.cos(i * 0.7), -0.16 + 0.03 * (i % 2), 0.4 * Math.sin(i * 0.7));
    return head;
  });
  return of(-0.33, leaf, ...heads);
};

/** A rose laid open on the water, with the flame at its heart. */
const rose = (): Vessel => {
  const petals = stuff({ bothSides: true, surface: "albedo = mix(vec3(0.4, 0.02, 0.05), vec3(0.8, 0.2, 0.24), vUv.y) * (0.8 + 0.3 * noise(vec2(vUv.x * 19.0, vUv.y * 3.0))); glows = lightThrough(albedo, n, vAt) * (0.6 + 0.9 * vUv.y);" });
  const flower = new Group();
  for (const [many, tilt, long, wide] of [[7, 1.25, 0.66, 0.3], [6, 0.85, 0.56, 0.27], [5, 0.42, 0.44, 0.23]] as const) {
    const shape = petalShape(long, wide, 0.2);
    for (let i = 0; i < many; i += 1) {
      const holder = new Group();
      const one = new Mesh(shape, petals);
      one.rotation.x = tilt;
      one.position.z = 0.1;
      holder.add(one);
      holder.rotation.y = ((i + tilt) / many) * 2 * Math.PI;
      holder.position.y = -0.33;
      flower.add(holder);
    }
  }
  return of(-0.33, flower);
};

export const VESSELS = { cup: () => clayCup(), spouted, stone, standing, hanging, lotus, leafBoat, rose };
