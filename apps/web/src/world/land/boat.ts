import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Group, Mesh } from "three";
import { turned } from "../brass.ts";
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

/** Someone in a robe, a unit tall, standing or sitting. */
export function person(sits = false): BufferGeometry {
  const body: [number, number][] = sits
    ? [[0, 0], [0.24, 0], [0.26, 0.05], [0.21, 0.14], [0.145, 0.28], [0.15, 0.4], [0.115, 0.5], [0.05, 0.535], [0.055, 0.56], [0.082, 0.6], [0.088, 0.65], [0.07, 0.71], [0, 0.735]]
    : [[0, 0], [0.135, 0], [0.13, 0.2], [0.115, 0.42], [0.12, 0.6], [0.135, 0.74], [0.105, 0.82], [0.04, 0.85], [0.045, 0.87], [0.066, 0.9], [0.07, 0.94], [0.055, 0.985], [0, 1]];
  return turned(body, 14).scale(1, 1, 0.78);
}

/** The boat on Galilee: a mast, a yard with its sail furled, and the disciples in it. It is a unit long. */
export function fishingBoat(): Group {
  const boat = new Group();
  const wood = planks();
  boat.add(new Mesh(hull(1, 0.27, 0.13), wood));
  const mast = new Mesh(new CylinderGeometry(0.006, 0.009, 0.62, 8).translate(0, 0.34, 0), wood);
  const yard = new Mesh(new CylinderGeometry(0.0045, 0.0045, 0.72, 6).rotateZ(1.16), wood);
  yard.position.set(0.03, 0.55, 0);
  const furled = new Mesh(new CylinderGeometry(0.016, 0.02, 0.56, 9, 14).rotateZ(1.16), cloth("vec3(0.6, 0.53, 0.42)"));
  furled.position.set(0.032, 0.538, 0.005);
  boat.add(mast, yard, furled);
  const robes = ["vec3(0.42, 0.36, 0.28)", "vec3(0.24, 0.17, 0.12)", "vec3(0.3, 0.24, 0.24)", "vec3(0.2, 0.21, 0.24)"].map(cloth);
  const seats = [
    { x: -0.36, z: 0.0, tall: 0.24, sits: false }, { x: -0.25, z: 0.05, tall: 0.26, sits: true }, { x: -0.15, z: -0.04, tall: 0.26, sits: true }, { x: -0.06, z: 0.05, tall: 0.24, sits: false },
    { x: 0.09, z: 0.03, tall: 0.26, sits: true }, { x: 0.17, z: -0.05, tall: 0.24, sits: false }, { x: 0.26, z: 0.03, tall: 0.26, sits: true }, { x: 0.36, z: 0, tall: 0.23, sits: false },
  ];
  seats.forEach(({ x, z, tall, sits }, i) => {
    const one = new Mesh(person(sits), robes[i % robes.length]!);
    one.position.set(x, 0.035 + 0.05 * x * x, z);
    one.scale.setScalar(tall);
    one.rotation.y = i * 1.3;
    boat.add(one);
  });
  return boat;
}
