import { BufferGeometry, Float32BufferAttribute, Mesh, type ShaderMaterial } from "three";
import { stuff } from "../stuff.ts";

interface Lie {
  /** From where to where across, and from the near edge to the far one. */
  x: [from: number, to: number];
  z: [near: number, far: number];
  /** How many steps across and away. More of them are taken near the eye. */
  steps: [across: number, away: number];
  high(x: number, z: number): number;
}

/** Ground as a sheet whose height is worked out at every point. */
export function ground({ x: [left, right], z: [near, far], steps: [across, away], high }: Lie): BufferGeometry {
  const wide = across + 1;
  const position = new Float32Array(wide * (away + 1) * 3);
  const normal = new Float32Array(position.length);
  const index = new Uint32Array(across * away * 6);
  let [p, q] = [0, 0];
  for (let j = 0; j <= away; j += 1) {
    const t = j / away;
    const z = near + (far - near) * t ** 1.5;
    for (let i = 0; i <= across; i += 1) {
      const x = left + ((right - left) * i) / across;
      const e = 0.4 * ((right - left) / across);
      const y = high(x, z);
      const [dx, dz] = [(high(x + e, z) - y) / e, (high(x, z + e) - y) / e];
      const long = Math.hypot(dx, 1, dz);
      position.set([x, y, z], p);
      normal.set([-dx / long, 1 / long, -dz / long], p);
      p += 3;
      if (i && j) {
        const at = j * wide + i;
        index.set([at - wide - 1, at - wide, at, at - wide - 1, at, at - 1], q);
        q += 6;
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new Float32BufferAttribute(position, 3));
  shape.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  shape.setIndex([...index]);
  return shape;
}

/** Rock with snow wherever it can lie. `line` is how high the snow begins. */
export const snowyRock = (line: number, scale = 1): ShaderMaterial =>
  stuff({
    uniforms: { uLine: { value: line }, uScale: { value: scale } },
    alsoSurface: "uniform float uLine;\nuniform float uScale;",
    surface: `
  vec3 q = vAt / uScale;
  float broken = noise3(q * vec3(1.6, 4.5, 1.6)) * 0.5 + noise3(q * vec3(5.0, 13.0, 5.0)) * 0.3 + noise3(q * vec3(17.0, 40.0, 17.0)) * 0.2;
  float lies = smoothstep(0.3, 0.52, n.y + 0.5 * (broken - 0.5)) * smoothstep(uLine - 0.35 * uScale, uLine + 0.25 * uScale, vAt.y + (broken - 0.5) * 1.1 * uScale);
  vec3 rock = mix(vec3(0.1, 0.085, 0.075), vec3(0.23, 0.2, 0.18), broken);
  albedo = mix(rock, vec3(0.9, 0.93, 0.98), lies);
  n = normalize(n + (vec3(noise3(q * 7.0), noise3(q * 7.0 + 30.0), noise3(q * 7.0 + 60.0)) - 0.5) * mix(0.75, 0.16, lies));
  gloss = 0.06 * lies;`,
  });

/** Dry hills, greener where they hold water. */
export const hillside = (dry = "vec3(0.33, 0.26, 0.16)", green = "vec3(0.13, 0.17, 0.07)"): ShaderMaterial =>
  stuff({
    surface: `
  float broken = noise3(vAt * 0.9) * 0.6 + noise3(vAt * 3.1) * 0.4;
  float steep = smoothstep(0.95, 0.7, n.y);
  albedo = mix(${green}, ${dry}, smoothstep(0.35, 0.65, broken + 0.25 * steep)) * (0.75 + 0.5 * noise3(vAt * 9.0));
  n = normalize(n + (vec3(noise3(vAt * 5.0), 0.5, noise3(vAt * 5.0 + 60.0)) - 0.5) * 0.5);`,
  });

export const lying = (lie: Lie, material: ShaderMaterial): Mesh => new Mesh(ground(lie), material);
