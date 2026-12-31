import { BufferGeometry, Color, LatheGeometry, type ShaderMaterial, Vector2 } from "three";
import { type Making, stuff } from "./stuff.ts";

/** Something turned on a wheel, from the points of its outline: how far out, and how high. */
export const turned = (outline: [out: number, high: number][], around = 40): BufferGeometry =>
  new LatheGeometry(outline.map(([x, y]) => new Vector2(Math.max(x, 0.0001), y)), around);

/** Metal that has been handled for years: bright where it is touched, and darker in the hollows. */
export const ofMetal = (color = "#d9a44e", gloss = 0.86): Making => ({
  bothSides: true,
  uniforms: { uMetal: { value: new Color(color) }, uShines: { value: gloss } },
  also: ["uniform vec3 uMetal;\nuniform float uShines;"],
  surface: `
  float worn = noise3(vOwn * 7.0) * 0.7 + noise3(vOwn * 23.0) * 0.3;
  float turned = noise(vec2(vOwn.y * 160.0, 3.0));
  n = normalize(n + vec3(0.0, (turned - 0.5) * 0.1, 0.0) + 0.05 * (vec3(worn, noise3(vOwn * 11.0 + 5.0), 0.5) - 0.5));
  albedo = uMetal * 0.17;
  glows = polished(uMetal * uShines * (0.75 + 0.45 * worn), n, vAt);`,
});
export const metal = (color?: string, gloss?: number): ShaderMaterial => stuff(ofMetal(color, gloss));

/** Oil in the bowl of a lamp, which shines. */
export const oil = (): ShaderMaterial => stuff({ surface: `albedo = vec3(0.3, 0.17, 0.03); gloss = 1.0;` });

/** A small brass lamp on a foot. The flame stands at 0, and is a unit tall. */
export const DIYA: [number, number][] = [
  [0, -0.4], [0.2, -0.4], [0.225, -0.385], [0.2, -0.36], [0.1, -0.335], [0.062, -0.3], [0.085, -0.275], [0.062, -0.25],
  [0.1, -0.225], [0.26, -0.17], [0.37, -0.09], [0.415, 0], [0.445, 0.012], [0.45, 0.03], [0.43, 0.036], [0.4, 0.01], [0.34, -0.05], [0.2, -0.085], [0, -0.095],
];
