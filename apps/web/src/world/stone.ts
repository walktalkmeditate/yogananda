import { BufferGeometry, Color, Float32BufferAttribute, type ShaderMaterial } from "three";
import carving from "./glsl/carving.glsl?raw";
import { stuff } from "./stuff.ts";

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
    also: "",
    alsoSurface: `uniform vec3 uStone;\n${carving}`,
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

/** Plain old stone, for what the altar stands on. Its front can carry a row of carved lotus petals. */
export function ledgeStone({ color = STONE, petals = false }: { color?: string; petals?: boolean } = {}): ShaderMaterial {
  return stuff({
    uniforms: { uStone: { value: new Color(color) }, uTall: { value: 1 }, uTop: { value: 0 } },
    alsoSurface: `uniform vec3 uStone;\nuniform float uTall;\nuniform float uTop;\n${carving}`,
    surface: `
  float grain = grainOf(vAt * 1.6);
  albedo = uStone * (0.3 + 0.95 * grain);
  float top = smoothstep(0.6, 0.9, n.y);
  gloss = mix(0.06, 0.24 + 0.2 * noise3(vAt * 9.0), top);
  n = bumped(n, grain, 0.0011);
  ${
    petals
      ? `float v = (uTop - vAt.y) / uTall;
  if (vNormal.z > 0.7 && v < 1.0) {
    float u = vAt.x / (uTall * 0.86);
    float e = 0.03;
    float h = petals(u, v);
    n = normalize(n - vec3((petals(u + e, v) - h) / e * 0.3, -(petals(u, min(1.0, v + e)) - h) / e * -0.26, 0.0));
    albedo *= 0.32 + 0.75 * smoothstep(0.0, 0.7, h);
    open = 0.25 + 0.75 * smoothstep(0.0, 0.6, h);
  }`
      : ""
  }`,
  });
}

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
