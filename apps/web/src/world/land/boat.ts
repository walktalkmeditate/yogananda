import { BufferGeometry, Float32BufferAttribute } from "three";
import { stuff } from "../stuff.ts";

/** A hull with a high stem and stern, `long` from end to end, measured from 0 at the water. */
export function hull(long: number, beam: number, deep: number, sheer = 0.55): BufferGeometry {
  const shape = new BufferGeometry();
  const [steps, around] = [36, 12];
  const [position, uv, index]: number[][] = [[], [], []];
  for (let i = 0; i <= steps; i += 1) {
    const t = (i / steps) * 2 - 1;
    const full = Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 2.6));
    const rail = deep * (0.55 + sheer * t * t * (1 + 0.35 * t));
    const keel = -deep * 0.32 * (1 - Math.abs(t) ** 3) + rail * Math.max(0, (Math.abs(t) - 0.86) / 0.14);
    for (let j = 0; j <= around; j += 1) {
      const turn = (j / around) * Math.PI;
      const side = -Math.cos(turn);
      const down = Math.sin(turn) ** 0.75;
      position!.push((t * long) / 2, rail + (keel - rail) * down, side * beam * 0.5 * full * (1 - 0.18 * down));
      uv!.push(i / steps, j / around);
      if (i && j) {
        const at = i * (around + 1) + j;
        index!.push(at - around - 2, at - 1, at, at - around - 2, at, at - around - 1);
      }
    }
  }
  shape.setAttribute("position", new Float32BufferAttribute(position!, 3));
  shape.setAttribute("uv", new Float32BufferAttribute(uv!, 2));
  shape.setIndex(index!);
  shape.computeVertexNormals();
  return shape;
}

export const planks = (color = "vec3(0.15, 0.095, 0.055)") =>
  stuff({
    bothSides: true,
    surface: `
  float seam = smoothstep(0.42, 0.5, abs(fract(vUv.y * 9.0) - 0.5));
  albedo = ${color} * (0.6 + 0.7 * noise(vec2(vUv.x * 60.0, vUv.y * 9.0))) * (1.0 - 0.5 * seam);`,
  });

export const cloth = (color: string) =>
  stuff({
    bothSides: true,
    surface: `
  albedo = ${color} * (0.8 + 0.35 * noise(vOwn.xy * 40.0));
  glows = lightThrough(albedo, n, vAt) * 0.4 + inSunlight(albedo, 0.22 * max(0.0, -dot(n, uSun)));`,
  });
