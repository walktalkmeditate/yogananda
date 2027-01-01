import { BufferGeometry, Color, Float32BufferAttribute, RepeatWrapping, type ShaderMaterial, type Texture } from "three";
import carving from "./glsl/carving.glsl?raw";
import { clothFile } from "./cloth.ts";
import { stuff } from "./stuff.ts";
import { orPlain, photographAt } from "./texture.ts";

type Point = [x: number, y: number];

/** A line through points, with how far along it each lies and which way is out from it. */
export interface Edge {
  at: Point;
  out: Point;
  along: number;
}

/** Around a picture with a round arched top, from its left foot over the crown to its right foot. `along` is 0 at the crown. */
export function archEdge(wide: number, tall: number, steps = 72): Edge[] {
  const r = wide / 2;
  const upright = tall - r;
  const quarter = (Math.PI / 2) * r;
  const side = (across: 1 | -1): Edge[] =>
    [0, 0.33, 0.66].map((t) => ({ at: [across * r, upright * t], out: [across, 0], along: across * (quarter + upright * (1 - t)) }));
  const over = Array.from({ length: steps + 1 }, (_, i): Edge => {
    const turn = (i / steps - 0.5) * Math.PI;
    return { at: [Math.sin(turn) * r, upright + Math.cos(turn) * r], out: [Math.sin(turn), Math.cos(turn)], along: turn * r };
  });
  return [...side(-1), ...over, ...side(1).reverse()];
}

/** How a band stands out from the wall at each step across it: how far across, 0 to 1, and how far forward, in its own widths. */
type Profile = [across: number, forward: number][];

const ROUNDED: Profile = [
  [0, 0.05],
  [0.03, 0.34],
  [0.13, 0.36],
  [0.34, 0.4],
  [0.62, 0.52],
  [0.9, 0.46],
  [0.97, 0.44],
  [1, 0.3],
  [1, -0.55],
];

/** A carved band that follows an edge. The carving itself is the material's. */
export function band(edge: Edge[], wide: (along: number) => number, unit: number, profile = ROUNDED): BufferGeometry {
  const [position, normal, uv, alongs, acrosses, index]: number[][] = [[], [], [], [], [], []];
  const rows = profile.length;
  edge.forEach(({ at: [x, y], out: [ox, oy], along }, i) => {
    const w = wide(along);
    profile.forEach(([v, z], j) => {
      const [before, after] = [profile[Math.max(0, j - 1)]!, profile[Math.min(rows - 1, j + 1)]!];
      const [dv, dz] = [after[0] - before[0], after[1] - before[1]];
      const long = Math.hypot(dv, dz) || 1;
      position!.push(x + ox * w * v, y + oy * w * v, z * unit);
      normal!.push((-ox * dz) / long, (-oy * dz) / long, dv / long || 0.001);
      uv!.push(along / unit, v);
      alongs!.push(oy, -ox, 0);
      acrosses!.push((ox * dv) / long, (oy * dv) / long, dz / long);
      if (i && j) index!.push(...[(i - 1) * rows + j - 1, i * rows + j - 1, i * rows + j, (i - 1) * rows + j - 1, i * rows + j, (i - 1) * rows + j].reverse());
    });
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(normal!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setAttribute("aAlong", new Float32BufferAttribute(alongs!, 3));
  shape.setAttribute("aAcross", new Float32BufferAttribute(acrosses!, 3));
  shape.setIndex(index!);
  return shape;
}

/** The frame grows into a point at its crown. */
export const crowned = (wide: number) => (along: number): number => wide * (1 + 1.05 * Math.exp(-Math.abs(along) / (wide * 0.95)));

const STONE = "#8d8478";

export function carvedStone(color = STONE): ShaderMaterial {
  return stuff({
    framed: true,
    bothSides: true,
    uniforms: { uStone: { value: new Color(color) } },
    also: ["uniform vec3 uStone;", carving],
    surface: `
  float s = vUv.x;
  float v = clamp(vUv.y, 0.0, 1.0);
  float e = 0.03;
  float h = carving(v, s);
  float ds = (carving(v, s + e) - h) / e;
  float dv = (carving(min(1.0, v + e), s) - h) / e;
  float front = smoothstep(0.2, 0.6, abs(vNormal.z));
  vec3 cut = n - (vAlong * ds * 0.34 + vAcross * dv * 0.2) * front;
  n = cut / max(length(cut), 1e-3);
  float grain = grainOf(vAt * 1.6);
  albedo = uStone * (0.34 + 0.95 * grain) * (0.42 + 0.68 * smoothstep(0.02, 0.6, h));
  open = 0.35 + 0.65 * smoothstep(0.0, 0.55, h);
  gloss = 0.1 * h;`,
  });
}

/* The same for every altar, so that they load once. */
const MARBLE = { uMarble: { value: null as Texture | null }, uPlant: { value: null as Texture | null } };

/** Waits for the photographs that marble is painted with. */
export async function marbleReady(): Promise<void> {
  [MARBLE.uMarble.value, MARBLE.uPlant.value] = await Promise.all([orPlain(photographAt(clothFile("marble")), new Color("#d5cfc3")), orPlain(photographAt(clothFile("plant")), new Color("#000"))]);
  for (const one of [MARBLE.uMarble.value, MARBLE.uPlant.value]) one.wrapS = one.wrapT = RepeatWrapping;
}

/** Polished white marble. Its front can have a row of flowering plants set in it in gold, and it has a line of gold along its upper edge. */
export function marble({ plants = false }: { plants?: boolean } = {}): ShaderMaterial {
  return stuff({
    uniforms: { ...MARBLE, uTall: { value: 1 }, uUpper: { value: 0 }, uPlanted: { value: plants ? 1 : 0 } },
    also: ["uniform sampler2D uMarble;\nuniform sampler2D uPlant;\nuniform float uTall;\nuniform float uUpper;\nuniform float uPlanted;"],
    surface: `
  float isTop = smoothstep(0.6, 0.9, vNormal.y);
  vec2 lies = isTop > 0.5 ? vAt.xz * vec2(1.0, 1.4) + 0.37 : vAt.xy;
  vec3 veins = texture2D(uMarble, lies * 1.15).rgb;
  albedo = mix(vec3(0.78, 0.75, 0.69), veins * vec3(0.98, 0.94, 0.88), 0.5);
  gloss = 0.34;
  sunny = mix(1.0, IN_SHADE, isTop);
  float under = uUpper - vAt.y;
  float gold = 0.0;
  if (isTop < 0.5 && vNormal.z > 0.5) {
    if (uPlanted > 0.5) {
      vec2 on = vec2(vAt.x / (uTall * 0.8) + 0.5, (under / uTall - 0.17) / 0.78);
      float inside = step(0.0, on.y) * step(on.y, 1.0);
      vec2 e = vec2(1.0 / 200.0, 0.0);
      float h = texture2D(uPlant, on).r * inside;
      float right = texture2D(uPlant, on + e).r * inside;
      float below = texture2D(uPlant, on + e.yx).r * inside;
      gold = smoothstep(0.24, 0.42, h);
      n = normalize(n + vec3(h - right, below - h, 0.0) * 2.4);
      open = 1.0 - 0.35 * smoothstep(0.02, 0.2, h) * (1.0 - gold);
    }
    float line = smoothstep(0.0046, 0.0052, under) * smoothstep(0.0078, 0.0072, under);
    gold = max(gold, line);
  }
  albedo = mix(albedo, vec3(0.1, 0.055, 0.012), gold);
  gloss *= 1.0 - gold;
  glows = polished(vec3(1.0, 0.66, 0.24), n, vAt) * gold;`,
  });
}

/** What is under a cloth, and seen only where that ends: nearly nothing. */
export const underCloth = (): ShaderMaterial => stuff({ surface: "albedo = vec3(0.012, 0.007, 0.004); open = 0.3;" });

/** A slab from one side of the window to the other, or as wide as it is made. */
export function slab(): BufferGeometry {
  const faces = [
    { origin: [-0.5, 0, 0], right: [1, 0, 0], up: [0, 1, 0], out: [0, 0, 1] },
    { origin: [-0.5, 1, 0], right: [1, 0, 0], up: [0, 0, -1], out: [0, 1, 0] },
    { origin: [0.5, 0, 0], right: [0, 0, -1], up: [0, 1, 0], out: [1, 0, 0] },
    { origin: [-0.5, 0, -1], right: [0, 0, 1], up: [0, 1, 0], out: [-1, 0, 0] },
  ] as const;
  const [position, normal, uv, index]: number[][] = [[], [], [], []];
  faces.forEach(({ origin, right, up, out }, f) => {
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      position!.push(...[0, 1, 2].map((i) => origin[i]! + right[i]! * a + up[i]! * b));
      normal!.push(...out);
      uv!.push(a, b);
    }
    index!.push(...[0, 1, 2, 0, 2, 3].map((i) => f * 4 + i));
  });
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(normal!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  return shape;
}
