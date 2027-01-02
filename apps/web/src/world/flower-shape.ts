import type { DayFlowerName } from "@yogananda/core";
import { BufferGeometry, Color, Float32BufferAttribute, type IUniform, Matrix4, type ShaderMaterial, Vector3 } from "three";
import { petals } from "./petals.ts";

/** How finely a petal is made. Nobody holds the flowers of a garland in their hand. */
const [ROWS, COLUMNS] = [14, 8];

/** One ring of petals, in flower heads: how far out it begins, how long and wide its petals are, how steeply they rise, and how they bend from there. */
export interface Ring {
  many: number;
  from: number;
  long: number;
  wide: number;
  rises: number;
  bends: number;
  high?: number;
  /** How far along a petal is widest, and how pointed it ends, 0 for round to 1. */
  widest: number;
  pointed: number;
  /** How much its sides are lifted, and how wavy its edge is. */
  cups: number;
  waves?: number;
  /** Each petal lies over the next one, as they do in a frangipani. */
  turns?: number;
  inner: Color;
  outer: Color;
}

export const color = (r: number, g: number, b: number): Color => new Color(r, g, b);
export const LEAF = color(0.06, 0.13, 0.035);

/** What closes the middle of a flower, or the altar would be seen through it. */
const closing = (high: number, inner: Color): Ring => ({ many: 5, from: -0.05, long: 0.24, wide: 0.3, rises: 0.45, bends: -0.2, high, widest: 0.6, pointed: 0, cups: 0.3, inner, outer: inner });

export const RINGS: Record<DayFlowerName, Ring[]> = {
  rose: [
    { many: 5, from: 0.2, long: 0.95, wide: 0.92, rises: 0.22, bends: -0.75, widest: 0.66, pointed: 0.06, cups: 0.16, waves: 0.03, inner: color(0.2, 0.004, 0.012), outer: color(0.55, 0.022, 0.045) },
    { many: 5, from: 0.17, long: 0.8, wide: 0.84, rises: 0.62, bends: -0.8, high: 0.05, widest: 0.66, pointed: 0.04, cups: 0.2, waves: 0.03, inner: color(0.22, 0.005, 0.014), outer: color(0.6, 0.026, 0.052) },
    { many: 5, from: 0.13, long: 0.66, wide: 0.7, rises: 1.0, bends: -0.72, high: 0.08, widest: 0.64, pointed: 0.02, cups: 0.24, inner: color(0.24, 0.006, 0.016), outer: color(0.64, 0.032, 0.06) },
    { many: 4, from: 0.08, long: 0.54, wide: 0.54, rises: 1.3, bends: -0.5, high: 0.1, widest: 0.6, pointed: 0, cups: 0.3, turns: 0.35, inner: color(0.24, 0.007, 0.018), outer: color(0.66, 0.04, 0.066) },
    { many: 3, from: 0.03, long: 0.46, wide: 0.36, rises: 1.5, bends: -0.2, high: 0.12, widest: 0.6, pointed: 0, cups: 0.36, turns: 0.5, inner: color(0.22, 0.007, 0.018), outer: color(0.6, 0.04, 0.066) },
    closing(0.16, color(0.26, 0.008, 0.02)),
  ],
  lotus: [
    { many: 9, from: 0.14, long: 0.98, wide: 0.4, rises: 0.22, bends: 0.3, widest: 0.52, pointed: 0.9, cups: 0.3, inner: color(0.92, 0.82, 0.74), outer: color(0.84, 0.3, 0.42) },
    { many: 8, from: 0.13, long: 0.86, wide: 0.37, rises: 0.62, bends: 0.34, high: 0.02, widest: 0.52, pointed: 0.9, cups: 0.32, inner: color(0.94, 0.86, 0.78), outer: color(0.87, 0.38, 0.48) },
    { many: 7, from: 0.11, long: 0.7, wide: 0.32, rises: 1.0, bends: 0.3, high: 0.03, widest: 0.54, pointed: 0.85, cups: 0.34, inner: color(0.96, 0.9, 0.82), outer: color(0.9, 0.5, 0.56) },
  ],
  marigold: [
    { many: 17, from: 0.34, long: 0.66, wide: 0.34, rises: -0.02, bends: -0.34, widest: 0.72, pointed: 0.02, cups: 0.08, waves: 0.07, inner: color(0.6, 0.13, 0.004), outer: color(0.9, 0.3, 0.01) },
    { many: 15, from: 0.3, long: 0.56, wide: 0.32, rises: 0.34, bends: -0.36, high: 0.08, widest: 0.72, pointed: 0.02, cups: 0.1, waves: 0.08, inner: color(0.64, 0.15, 0.005), outer: color(0.94, 0.36, 0.012) },
    { many: 13, from: 0.23, long: 0.48, wide: 0.29, rises: 0.66, bends: -0.36, high: 0.16, widest: 0.72, pointed: 0.02, cups: 0.12, waves: 0.09, inner: color(0.68, 0.18, 0.006), outer: color(0.97, 0.42, 0.016) },
    { many: 10, from: 0.14, long: 0.42, wide: 0.26, rises: 0.98, bends: -0.32, high: 0.23, widest: 0.72, pointed: 0.02, cups: 0.14, waves: 0.1, inner: color(0.72, 0.2, 0.008), outer: color(0.98, 0.48, 0.02) },
    { many: 7, from: 0.04, long: 0.36, wide: 0.22, rises: 1.3, bends: -0.2, high: 0.28, widest: 0.7, pointed: 0.02, cups: 0.16, waves: 0.1, inner: color(0.72, 0.22, 0.01), outer: color(0.98, 0.52, 0.03) },
    closing(0.3, color(0.66, 0.2, 0.01)),
  ],
  frangipani: [
    { many: 5, from: 0.03, long: 1.0, wide: 0.66, rises: 0.66, bends: -0.72, widest: 0.6, pointed: 0.16, cups: 0.14, turns: 0.34, inner: color(0.96, 0.56, 0.04), outer: color(0.97, 0.94, 0.84) },
    closing(0, color(0.8, 0.4, 0.03)),
  ],
  hibiscus: [
    { many: 5, from: 0.05, long: 1.0, wide: 0.94, rises: 0.72, bends: -0.86, widest: 0.7, pointed: 0.02, cups: 0.1, waves: 0.07, turns: 0.2, inner: color(0.2, 0.002, 0.02), outer: color(0.8, 0.045, 0.05) },
    closing(0, color(0.12, 0.001, 0.012)),
  ],
};

/** What holds a bud together, and spreads under the flower. */
const sepals = (long: number, wide: number, rises: number): Ring => ({ many: 5, from: 0.06, long, wide, rises, bends: -0.35, high: -0.06, widest: 0.34, pointed: 0.95, cups: 0.1, inner: LEAF.clone().multiplyScalar(2), outer: LEAF.clone().multiplyScalar(2.6) });
export const SEPALS: Partial<Record<DayFlowerName, Ring>> = { rose: sepals(0.6, 0.3, 0.1), marigold: sepals(0.5, 0.42, 0), hibiscus: sepals(0.42, 0.34, 0.55) };

/** A bud, in flower heads: how wide and tall it is, how far up it is widest, how wide its tip stays, and how far its petals are wound from foot to tip. */
export interface Bud {
  wide: number;
  tall: number;
  widest: number;
  tip: number;
  wound: number;
}

export const BUDS: Record<DayFlowerName, Bud> = {
  rose: { wide: 0.33, tall: 0.92, widest: 0.42, tip: 0.24, wound: 0.9 },
  lotus: { wide: 0.36, tall: 1.12, widest: 0.4, tip: 0.03, wound: 0.25 },
  marigold: { wide: 0.34, tall: 0.62, widest: 0.62, tip: 0.72, wound: 0.3 },
  frangipani: { wide: 0.17, tall: 1.05, widest: 0.5, tip: 0.1, wound: 2.4 },
  hibiscus: { wide: 0.22, tall: 1.02, widest: 0.46, tip: 0.12, wound: 2.0 },
};
/** Each ring lies inside the one before it, by this share of it, but never narrower than that. */
const INSIDE = { wide: 0.17, least: 0.16 };
/** A petal goes this far around its bud at most, to each side, and has one edge under the next: by so much of the bud's width. */
const AROUND = { most: 1.5, over: 0.1 };

/** How wide a bud is at this height, as a share of its widest. */
const roundAt = ({ widest, tip }: Bud, high: number): number =>
  high < widest ? Math.sin((Math.PI / 2) * (0.3 + (0.7 * high) / widest)) : tip + (1 - tip) * Math.cos((Math.PI / 2) * Math.min(1, (high - widest) / (1 - widest)));

/** How a petal lies in a bud: in which ring, how tall that is, and when it opens, 0 to 1. */
export interface Folded {
  bud: Bud;
  ring: number;
  tall: number;
  when: number;
}

/** How much of the whole opening one petal takes. */
export const TAKES = 0.3;

/** Petals and leaves, put together into one shape. */
export class Shape {
  private readonly position: number[] = [];
  private readonly tint: number[] = [];
  private readonly index: number[] = [];
  private readonly bud: number[] = [];
  private readonly from: number[] = [];
  /** Across a petal and along it, 0 to 1. */
  private readonly own: number[] = [];

  /** One that grows from the middle along +x, and looks up along +z. */
  petal({ from, long, wide, rises, bends, high = 0, widest, pointed, cups, waves = 0, turns = 0, inner, outer }: Omit<Ring, "many">, how: Matrix4, own = 0, shade = 1, folded?: Folded): void {
    const first = this.position.length / 3;
    let [out, up] = [from, high];
    const at = new Vector3();
    const foot = new Vector3(from, 0, high).applyMatrix4(how);
    for (let i = 0; i <= ROWS; i += 1) {
      const t = i / ROWS;
      const angle = rises + bends * t;
      if (i) {
        out += (Math.cos(angle) * long) / ROWS;
        up += (Math.sin(angle) * long) / ROWS;
      }
      const grows = t / widest;
      const ends = Math.max(0, (t - widest) / (1 - widest));
      const half = (wide / 2) * (t < widest ? 0.26 + 0.74 * Math.sin((Math.min(1, grows) * Math.PI) / 2) : (1 - ends ** (2.6 - 1.5 * pointed)) ** (0.5 + 0.45 * pointed));
      for (let j = 0; j <= COLUMNS; j += 1) {
        const side = (2 * j) / COLUMNS - 1;
        const wavy = waves * Math.sin(side * 7 + own * 9) * t * t * Math.abs(side);
        at.set(out, side * half, up + cups * half * side * side * 1.6 + side * half * turns + wavy).applyMatrix4(how);
        this.position.push(at.x, at.y, at.z);
        this.own.push((side + 1) / 2, t);
        if (folded) {
          const { bud, ring, tall, when } = folded;
          const climbed = (tall / bud.tall) * t;
          const around = bud.wide * Math.max(INSIDE.least, 1 - INSIDE.wide * ring) * roundAt(bud, climbed);
          const turn = bud.wound * climbed + side * Math.min(AROUND.most, half / around);
          const over = around + bud.wide * AROUND.over * side * Math.sin(Math.PI * Math.min(1, climbed + 0.1));
          at.set(Math.cos(turn) * over, Math.sin(turn) * over, tall * t).applyMatrix4(how);
          this.bud.push(at.x, at.y, at.z);
          this.from.push(foot.x, foot.y, foot.z, when * (1 - TAKES));
        }
        const pale = t * t * (3 - 2 * t);
        const vein = 1 - 0.1 * Math.exp(-((side * 3) ** 2));
        const lit = shade * vein * (0.72 + 0.36 * t);
        this.tint.push(...(["r", "g", "b"] as const).map((one) => (inner[one] + (outer[one] - inner[one]) * pale) * lit));
        if (i && j) {
          const k = first + i * (COLUMNS + 1) + j;
          this.index.push(k - COLUMNS - 2, k - 1, k, k - COLUMNS - 2, k, k - COLUMNS - 1);
        }
      }
    }
  }

  private laid(position: number[]): BufferGeometry {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(position, 3));
    shape.setIndex(this.index);
    shape.computeVertexNormals();
    return shape;
  }

  done(): BufferGeometry {
    const shape = this.laid(this.position);
    shape.setAttribute("color", new Float32BufferAttribute(this.tint, 3));
    shape.setAttribute("uv", new Float32BufferAttribute(this.own, 2));
    if (!this.bud.length) return shape;
    const bud = this.laid(this.bud);
    shape.setAttribute("aBud", bud.getAttribute("position"));
    shape.setAttribute("aBudLooks", bud.getAttribute("normal"));
    shape.setAttribute("aFrom", new Float32BufferAttribute(this.from, 4));
    return shape;
  }
}

/** What the petals of an opening flower are told: how far it is open, how much light is in its heart, and how much of its own it has. */
export interface Opening {
  [name: string]: IUniform<number>;
  uOpen: IUniform<number>;
  uHeart: IUniform<number>;
  uPale: IUniform<number>;
}

/** Where the heart of a flower is, in flower heads from its foot: in the middle of a bud, and deep in an open one. */
const HEART = { bud: 0.42, open: 0.14 };
export const heartAt = (open: number): number => HEART.bud + (HEART.open - HEART.bud) * open;

/** The petals of a shape that was folded. Each turns about its own foot, and a light in the heart shines through them all. */
export const openingPetals = (opening: Opening): ShaderMaterial =>
  petals({
    uniforms: opening,
    also: ["uniform float uOpen;\nuniform float uHeart;\nuniform float uPale;"],
    surface: `
    vec3 away = vOwn - vec3(0.0, 0.0, mix(${HEART.bud}, ${HEART.open}, uOpen));
    glows += (albedo * 1.3 + 0.03) * mix(FIRE, CORE, 0.4) * uHeart * exp(-2.0 * dot(away, away)) * (0.7 + 0.6 * noise3(vOwn * 7.0)) + albedo * uPale;`,
    alsoMoves: "uniform float uOpen;\nattribute vec3 aBud;\nattribute vec3 aBudLooks;\nattribute vec4 aFrom;",
    moves: `float turned = smoothstep(aFrom.w, aFrom.w + ${TAKES}, uOpen);
  vec3 was = aBud - aFrom.xyz;
  vec3 will = position - aFrom.xyz;
  p = aFrom.xyz + normalize(mix(was, will, turned) + vec3(0.0, 0.0, 1e-4)) * mix(length(was), length(will), turned);
  n = normalize(mix(aBudLooks, normal, turned) + vec3(0.0, 0.0, 1e-4));
  vOwn = p;`,
  });

export const petalsOf = (name: DayFlowerName): number => RINGS[name].reduce((all, { many }) => all + many, 0);

/** One petal by itself, lying on its back around the middle. One unit is about its length. */
export function petalOf(name: DayFlowerName): BufferGeometry {
  const shape = new Shape();
  const ring = RINGS[name][0]!;
  shape.petal({ ...ring, from: -ring.long / 2, rises: 0.2, bends: -0.1, high: 0, turns: 0, cups: 0.3 }, new Matrix4(), 1);
  return shape.done();
}

/** How a color dries: half of it goes brown, and all of it darker. */
const dried = ({ r, g, b }: Color): Color => {
  const light = 0.3 * r + 0.55 * g + 0.15 * b;
  return color(0.4 * (r + 1.15 * light), 0.4 * (g + 0.85 * light), 0.4 * (b + 0.5 * light));
};
const flat = { rises: 0, bends: 0, high: 0, waves: 0, turns: 0, cups: 0 };
/** Each ring lies on the one under it. */
const LIES_OVER = 0.004;

/** A flower as it lies pressed in a book: its head in the middle, and its stem down along -y. */
export function pressed(name: DayFlowerName): BufferGeometry {
  const shape = new Shape();
  const at = (turn: number, high: number, x = 0, y = 0): Matrix4 => new Matrix4().makeRotationZ(turn).setPosition(x, y, high);
  const green = { ...flat, from: 0, inner: dried(LEAF.clone().multiplyScalar(2.4)), outer: dried(LEAF.clone().multiplyScalar(3)) };
  shape.petal({ ...green, long: 2.1, wide: 0.07, widest: 0.4, pointed: 0.1 }, at(-Math.PI / 2, 0));
  for (const side of [1, -1]) shape.petal({ ...green, long: 0.72, wide: 0.32, widest: 0.42, pointed: 0.95 }, at(-Math.PI / 2 + side * 0.95, LIES_OVER, 0, -1.25 - side * 0.14));
  RINGS[name].forEach((ring, nth) => {
    for (let i = 0; i < ring.many; i += 1) shape.petal({ ...ring, ...flat, inner: dried(ring.inner), outer: dried(ring.outer) }, at(((i + 0.37 * nth) / ring.many) * 2 * Math.PI, LIES_OVER * (nth + 1 + 0.5 * (i % 2))), i, 0.85 + 0.15 * (i % 3));
  });
  return shape.done();
}
