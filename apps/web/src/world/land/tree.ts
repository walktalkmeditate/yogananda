import { BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Quaternion, type ShaderMaterial, Vector3 } from "three";
import { stuff } from "../stuff.ts";
import type { Planted } from "./palm.ts";
import { dice } from "./rough.ts";

export interface Habit {
  seed: number;
  /** How far the trunk goes up before it branches, how wide the crown is, and how flat its clumps of leaves are, all in tree heights. */
  bare: number;
  crown: number;
  flat: number;
  clumps: number;
  leaves: number;
  leaf: number;
}

export const CYPRESS: Habit = { seed: 5, bare: 0.4, crown: 0.44, flat: 0.24, clumps: 19, leaves: 330, leaf: 0.0125 };
export const EUCALYPTUS: Habit = { seed: 11, bare: 0.36, crown: 0.24, flat: 0.72, clumps: 16, leaves: 240, leaf: 0.014 };
export const BANYAN: Habit = { seed: 17, bare: 0.3, crown: 0.52, flat: 0.5, clumps: 21, leaves: 300, leaf: 0.018 };

/** A tree a unit tall: a trunk that forks, and clumps of leaves at the ends of its branches. */
export function treeShape({ seed, bare, crown, flat, clumps, leaves, leaf }: Habit): BufferGeometry {
  const roll = dice(seed * 7919);
  const [position, normal, color, uv, index]: number[][] = [[], [], [], [], []];
  const vertex = (p: Vector3, n: Vector3, loose: number, isLeaf: number, tone: number) => {
    position!.push(p.x, p.y, p.z);
    normal!.push(n.x, n.y, n.z);
    color!.push(loose, isLeaf, tone);
    uv!.push(isLeaf, tone);
    return position!.length / 3 - 1;
  };
  const limb = (from: Vector3, to: Vector3, a: number, b: number) => {
    const sides = 6;
    const way = to.clone().sub(from).normalize();
    const u = new Vector3(0, 0, 1).cross(way).normalize();
    const v = way.clone().cross(u);
    const [parts] = [5];
    const bend = u.clone().multiplyScalar((roll() - 0.5) * 0.06).addScaledVector(v, (roll() - 0.5) * 0.06);
    let before: number[] = [];
    for (let i = 0; i <= parts; i += 1) {
      const t = i / parts;
      const center = from.clone().lerp(to, t).addScaledVector(bend, Math.sin(Math.PI * t));
      const row = Array.from({ length: sides }, (_, j) => {
        const turn = (j / sides) * 2 * Math.PI;
        const n = u.clone().multiplyScalar(Math.cos(turn)).addScaledVector(v, Math.sin(turn));
        return vertex(center.clone().addScaledVector(n, a + (b - a) * t), n, center.y * 0.4, 0, 0.8);
      });
      if (i) row.forEach((at, j) => {
        const next = (j + 1) % sides;
        index!.push(before[j]!, row[next]!, at, before[j]!, before[next]!, row[next]!);
      });
      before = row;
    }
  };
  const fork = new Vector3((roll() - 0.5) * 0.06, bare, (roll() - 0.5) * 0.06);
  limb(new Vector3(), fork, 0.03, 0.02);
  for (let c = 0; c < clumps; c += 1) {
    const turn = c * 2.4 + roll();
    const up = c / (clumps - 1);
    const out = crown * Math.sin(Math.PI * (0.18 + 0.72 * up)) * (0.55 + 0.45 * roll());
    const at = new Vector3(Math.cos(turn) * out, bare + (1 - bare) * (0.22 + 0.72 * up), Math.sin(turn) * out);
    limb(fork, at, 0.013, 0.004);
    const size = crown * (0.34 + 0.2 * roll());
    for (let l = 0; l < leaves; l += 1) {
      const way = new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize();
      const p = at.clone().add(new Vector3(way.x * size, way.y * size * flat, way.z * size).multiplyScalar(0.35 + 0.65 * Math.sqrt(roll())));
      const a = new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize().multiplyScalar(leaf * (0.7 + 0.6 * roll()));
      const b = a.clone().cross(way).normalize().multiplyScalar(leaf * 0.42);
      const tone = 0.45 + 0.55 * (0.5 + 0.5 * way.y) * (0.7 + 0.3 * roll());
      const n = way.clone().add(new Vector3(0, 0.35, 0)).normalize();
      const [i, j, k, m] = [vertex(p.clone().sub(a), n, 0.8, 1, tone), vertex(p.clone().add(b), n, 1, 1, tone), vertex(p.clone().add(a), n, 1, 1, tone), vertex(p.clone().sub(b), n, 1, 1, tone)];
      index!.push(i, j, k, i, k, m);
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(normal!, 3));
  shape.setAttribute("color", new Float32BufferAttribute(color!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  return shape;
}

const leafy = (green: string): ShaderMaterial =>
  stuff({
    vertexColors: true,
    bothSides: true,
    sways: `
  at.x += (sin(uTime * 0.6 + at.z * 0.9 + vOwn.y * 2.0) * 0.012 + sin(uTime * 2.1 + vOwn.x * 40.0 + vOwn.z * 31.0) * 0.004 * vTint.g) * vTint.r * length(vec3(place[1]));`,
    surface: `
  float leaf = step(0.5, vUv.x);
  albedo = mix(vec3(0.16, 0.125, 0.095) * (0.7 + 0.6 * noise3(vOwn * 60.0)), ${green} * vUv.y, leaf);
  open = mix(1.0, 0.35 + 0.65 * vUv.y, leaf);
  n = normalize(vNormal);
  glows = inSunlight(albedo, leaf * 0.7 * pow(max(0.0, dot(normalize(vAt - cameraPosition), uSun)), 4.0));`,
  });

/** Trees of one kind, planted where they are wanted. */
export function trees(habit: Habit, where: Planted[], green = "vec3(0.07, 0.1, 0.045)"): Group {
  const grove = new Group();
  const many = new InstancedMesh(treeShape(habit), leafy(green), where.length);
  where.forEach(({ x, y, z, tall, turn = (x * 5.1 + z * 2.3) % 6.28 }, i) =>
    many.setMatrixAt(i, new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn), new Vector3(tall, tall, tall))),
  );
  many.frustumCulled = false;
  grove.add(many);
  return grove;
}
