import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import { angleOf, CHAPTERS, heightOf } from "./climb.ts";

type Profile = [radius: number, high: number][];
const [STONE, CLAY] = [0, 1];
/** How far out a lamp stands from the shaft, and how its bracket reaches there. */
const LAMP_OUT = 0.15;
const BRACKET: [out: number, high: number][] = [[-0.06, -0.19], [0.03, -0.17], [0.07, -0.1], [0.13, -0.045], [0.225, -0.03], [0.225, 0], [-0.06, 0]];
const BRACKET_WIDE = 0.055;
const BOWL: Profile = [[0.03, 0], [0.055, 0.016], [0.068, 0.045], [0.07, 0.062], [0.055, 0.056], [0, 0.03]];
/** One that burns for a saint is larger. */
const SAINTS = 1.4;

/** Faces of stone, gathered one after the other. */
class Solid {
  private readonly points: number[] = [];
  private readonly normals: number[] = [];
  private readonly tones: number[] = [];

  face(corners: [Vector3, Vector3, Vector3], normals: [Vector3, Vector3, Vector3] | undefined, tone: number): void {
    const [a, b, c] = corners;
    const flat = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    corners.forEach((corner, i) => {
      this.points.push(corner.x, corner.y, corner.z);
      const normal = normals?.[i] ?? flat;
      this.normals.push(normal.x, normal.y, normal.z);
      this.tones.push(tone);
    });
  }

  /** What a lathe would turn: a profile carried around an axis. With few sides its faces are flat. `ribs` cuts that many grooves into it. */
  turned(profile: Profile, sides: number, { at = new Vector3(), tone = STONE, isFlat = false, ribs = 0 } = {}): void {
    const point = (i: number, side: number): Vector3 => {
      const [radius, high] = profile[i]!;
      const angle = (side / sides) * 2 * Math.PI;
      const r = ribs ? radius * (1 - 0.13 * Math.abs(Math.sin((angle * ribs) / 2)) ** 3) : radius;
      return new Vector3(Math.sin(angle) * r, high, Math.cos(angle) * r).add(at);
    };
    const normal = (i: number, side: number): Vector3 => {
      const [before, after] = [profile[Math.max(0, i - 1)]!, profile[Math.min(profile.length - 1, i + 1)]!];
      const angle = (side / sides) * 2 * Math.PI;
      const [out, up] = [after[1] - before[1], before[0] - after[0]];
      return new Vector3(Math.sin(angle) * out, up, Math.cos(angle) * out).normalize();
    };
    const smooth = !isFlat && !ribs;
    for (let i = 1; i < profile.length; i++) {
      for (let side = 0; side < sides; side++) {
        const [a, b, c, d] = [point(i - 1, side), point(i - 1, side + 1), point(i, side + 1), point(i, side)];
        const [na, nb, nc, nd] = [normal(i - 1, side), normal(i - 1, side + 1), normal(i, side + 1), normal(i, side)];
        this.face([a, b, c], smooth ? [na, nb, nc] : undefined, tone);
        this.face([a, c, d], smooth ? [na, nc, nd] : undefined, tone);
      }
    }
  }

  /** A shape cut out of a slab, standing out from the axis at an angle. */
  slab(outline: [out: number, high: number][], from: number, angle: number, high: number, halfWide: number): void {
    const [out, side] = [new Vector3(Math.sin(angle), 0, Math.cos(angle)), new Vector3(Math.cos(angle), 0, -Math.sin(angle))];
    const at = ([away, up]: [number, number], way: number): Vector3 => out.clone().multiplyScalar(from + away).addScaledVector(side, way * halfWide).setY(high + up);
    outline.forEach((one, i) => {
      const next = outline[(i + 1) % outline.length]!;
      const [a, b, c, d] = [at(one, -1), at(one, 1), at(next, 1), at(next, -1)];
      this.face([a, b, c], undefined, STONE);
      this.face([a, c, d], undefined, STONE);
      if (i && i < outline.length - 1) {
        this.face([at(outline[0]!, 1), at(next, 1), at(one, 1)], undefined, STONE);
        this.face([at(outline[0]!, -1), at(one, -1), at(next, -1)], undefined, STONE);
      }
    });
  }

  built(): BufferGeometry {
    return new BufferGeometry().setAttribute("position", new Float32BufferAttribute(this.points, 3)).setAttribute("normal", new Float32BufferAttribute(this.normals, 3)).setAttribute("tone", new Float32BufferAttribute(this.tones, 1));
  }
}

const smooth = (from: number, to: number, at: number): number => {
  const t = Math.min(1, Math.max(0, (at - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** The same as in space.glsl, for the flames stand on what is built here. */
const shaftAt = (high: number): number => 0.43 + (0.235 - 0.43) * smooth(0.9, 9.4, high);
/** How far from the middle a lamp at this height stands, on a slim pillar. */
export const lampsOut = (high: number): number => shaftAt(high) + LAMP_OUT;

/** A deepastambha, the pillar of lamps that stands before a temple: round steps, a shaft of eight sides, a lamp for each chapter around it, and a great bowl on top. */
export function pillarOfLamps(saints: ReadonlySet<number>, girth: number): BufferGeometry {
  const solid = new Solid();
  const wide = (profile: Profile): Profile => profile.map(([radius, high]) => [radius * girth, high]);
  solid.turned(wide([[0.86, -0.25], [0.86, 0.16], [0.83, 0.2], [0.74, 0.2], [0.74, 0.4], [0.71, 0.44], [0.62, 0.44], [0.62, 0.6], [0.65, 0.66], [0.61, 0.74], [0.52, 0.82], [0.5, 0.9], [0.43, 0.93]]), 48);
  const shaft = Array.from({ length: 86 }, (_, i): [number, number] => [shaftAt(0.9 + i * 0.1), 0.9 + i * 0.1]);
  solid.turned(wide(shaft), 8, { isFlat: true });
  for (const high of [2.3, 3.72, 5.14, 6.56, 7.98]) {
    const r = shaftAt(high);
    solid.turned(wide([[r - 0.02, high - 0.06], [r + 0.03, high - 0.045], [r + 0.045, high], [r + 0.03, high + 0.045], [r - 0.02, high + 0.06]]), 32);
  }
  solid.turned(wide([[0.235, 8.98], [0.27, 9.04], [0.24, 9.1], [0.2, 9.14]]), 32);
  solid.turned(wide([[0.17, 9.12], [0.33, 9.17], [0.385, 9.25], [0.33, 9.33], [0.17, 9.38]]), 72, { ribs: 18 });
  solid.turned(wide([[0.12, 9.36], [0.1, 9.44], [0.15, 9.5], [0.29, 9.6], [0.335, 9.7], [0.34, 9.76], [0.29, 9.73], [0, 9.64]]), 36, { tone: CLAY });
  for (let chapter = 1; chapter <= CHAPTERS; chapter++) {
    const [high, angle] = [heightOf(chapter), angleOf(chapter)];
    const size = saints.has(chapter) ? SAINTS : 1;
    solid.slab(BRACKET.map(([out, up]) => [out * girth, up]), shaftAt(high) * girth, angle, high, BRACKET_WIDE * size);
    const from = lampsOut(high) * girth;
    solid.turned(BOWL.map(([radius, up]) => [radius * size, up]), 14, { at: new Vector3(Math.sin(angle) * from, high, Math.cos(angle) * from), tone: CLAY });
  }
  return solid.built();
}
