import { BufferGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Quaternion, type ShaderMaterial, Vector3 } from "three";
import { stuff } from "../stuff.ts";
import { dice } from "./rough.ts";

const SWAYS = `
  float high_ = vOwn.y;
  at.x += (sin(uTime * 0.55 + at.z * 0.7 + place[3][0] * 1.3) * 0.055 + sin(uTime * 1.35 + vOwn.x * 2.0 + place[3][0]) * 0.018) * vTint.r * length(vec3(place[1]));
  at.y += sin(uTime * 1.6 + vOwn.x * 3.0 + place[3][2]) * 0.02 * vTint.r * length(vec3(place[1]));`;

/** A coconut palm a unit tall: a leaning, ringed trunk, and fronds that hang from their own weight. */
export function palmShape(seed: number): BufferGeometry {
  const roll = dice(seed);
  const position: number[] = [];
  const color: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const vertex = (x: number, y: number, z: number, loose: number, leaf: number, along: number) => {
    position.push(x, y, z);
    color.push(loose, leaf, along);
    uv.push(leaf, along);
    return position.length / 3 - 1;
  };
  const lean = (roll() - 0.5) * 0.5;
  const trunk = (t: number): [number, number] => [lean * t * t, 0.86 * t];
  const [rings, sides] = [14, 7];
  for (let i = 0; i <= rings; i += 1) {
    const t = i / rings;
    const [cx, cy] = trunk(t);
    const thick = 0.022 * (1 - 0.45 * t) + 0.018 * Math.exp(-t * 14);
    for (let j = 0; j < sides; j += 1) {
      const turn = (j / sides) * 2 * Math.PI;
      const at = vertex(cx + Math.cos(turn) * thick, cy, Math.sin(turn) * thick, t * t * 0.5, 0, t);
      if (i) {
        const next = i * sides + ((j + 1) % sides);
        index.push(at - sides, at, next, at - sides, next, next - sides);
      }
    }
  }
  const [topX, topY] = trunk(1);
  const fronds = 15 + Math.floor(roll() * 4);
  for (let f = 0; f < fronds; f += 1) {
    const turn = (f / fronds) * 2 * Math.PI * 2.4 + roll() * 0.5;
    const rise = 0.9 - 1.25 * (f / fronds) + (roll() - 0.5) * 0.3;
    const long = 0.36 + 0.12 * roll();
    const [ox, oz] = [Math.cos(turn), Math.sin(turn)];
    const at = (t: number): Vector3 => {
      const out = long * t * Math.cos(rise * 0.7);
      return new Vector3(topX + ox * out, topY + long * (Math.sin(rise * 0.9) * t - (0.62 + 0.3 * (f / fronds)) * t * t), oz * out);
    };
    const leaflets = 26;
    for (let i = 1; i <= leaflets; i += 1) {
      const t = i / leaflets;
      const [here, before] = [at(t), at(t - 0.6 / leaflets)];
      const wide = long * 0.4 * Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.06)) ** 0.7 * (1 - 0.35 * t);
      for (const side of [-1, 1]) {
        const tip = new Vector3(here.x - oz * side * wide + ox * wide * 0.55, here.y - wide * (0.42 + 0.3 * roll()), here.z + ox * side * wide + oz * wide * 0.55);
        const loose = 0.5 + 0.5 * t;
        const [a, b, c] = [vertex(before.x, before.y, before.z, loose, 1, t), vertex(here.x, here.y, here.z, loose, 1, t), vertex(tip.x, tip.y, tip.z, loose + 0.2, 1, t)];
        index.push(a, b, c);
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position, 3));
  shape.setAttribute("color", new Float32BufferAttribute(color, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

let bark: ShaderMaterial | undefined;
const palmStuff = (): ShaderMaterial =>
  (bark ??= stuff({
    vertexColors: true,
    bothSides: true,
    sways: SWAYS,
    surface: `
  float leaf = step(0.5, vUv.x);
  float ringed = 0.7 + 0.4 * noise(vec2(vUv.y * 70.0, 3.0));
  albedo = mix(vec3(0.2, 0.165, 0.125) * ringed, vec3(0.06, 0.115, 0.03) * (0.75 + 0.6 * vUv.y), leaf);
  n = mix(n, normalize(n + vec3(0.0, 0.6, 0.0)), leaf);
  gloss = 0.12 * leaf;
  glows = inSunlight(albedo, leaf * 0.55 * pow(max(0.0, dot(normalize(vAt - cameraPosition), uSun)), 3.0));`,
  }));

export interface Planted {
  x: number;
  y: number;
  z: number;
  tall: number;
  turn?: number;
}

/** Palms, planted where they are wanted. */
export function palms(where: Planted[]): Group {
  const grove = new Group();
  const kinds = [7, 23, 41].map(palmShape);
  kinds.forEach((shape, k) => {
    const here = where.filter((_, i) => i % kinds.length === k);
    if (!here.length) return;
    const trees = new InstancedMesh(shape, palmStuff(), here.length);
    here.forEach(({ x, y, z, tall, turn = (x * 7.3 + z * 3.1) % 6.28 }, i) =>
      trees.setMatrixAt(i, new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn), new Vector3(tall, tall, tall))),
    );
    trees.frustumCulled = false;
    grove.add(trees);
  });
  return grove;
}
