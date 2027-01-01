import { BufferGeometry, Float32BufferAttribute, Mesh } from "three";
import { stuff } from "../stuff.ts";

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** The cobra of the story: a thin body that stands up out of the sand, and a hood it can spread. */
export function makeCobra(): { mesh: Mesh; pose(up: number, hood: number, sways: number): void } {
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
  albedo = mix(vec3(0.05, 0.036, 0.02), vec3(0.17, 0.12, 0.06), bands * 0.6 + 0.4 * step(0.0, n.z)) * scales;
  vec2 mark = vec2(vUv.y - 0.25, (vUv.x - 0.86) * 5.0) * 7.0;
  albedo = mix(albedo, vec3(0.42, 0.36, 0.22), smoothstep(0.28, 0.12, abs(length(mark) - 0.55)) * step(0.0, n.z) * 0.8);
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
