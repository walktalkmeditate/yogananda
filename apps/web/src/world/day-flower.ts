import type { DayFlowerName } from "@yogananda/core";
import { BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, Quaternion, type ShaderMaterial, SphereGeometry, TubeGeometry, Vector3 } from "three";
import { seeded } from "../scenes/drawing.ts";
import type { Life } from "./life.ts";
import { petals } from "./petals.ts";
import { stuff } from "./stuff.ts";
import { footShadow, type Mood, type Thing } from "./things.ts";

/** How finely a petal is made. Nobody holds the flowers of a garland in their hand. */
const [ROWS, COLUMNS] = [10, 6];

/** One ring of petals, in flower heads: how far out it begins, how long and wide its petals are, how steeply they rise, and how they bend from there. */
interface Ring {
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

const color = (r: number, g: number, b: number): Color => new Color(r, g, b);
const [LEAF, STALK, GOLD] = [color(0.06, 0.13, 0.035), color(0.075, 0.12, 0.04), color(0.9, 0.52, 0.06)];

/** What closes the middle of a flower, or the altar would be seen through it. */
const closing = (high: number, inner: Color): Ring => ({ many: 5, from: -0.05, long: 0.24, wide: 0.3, rises: 0.45, bends: -0.2, high, widest: 0.6, pointed: 0, cups: 0.3, inner, outer: inner });

const RINGS: Record<DayFlowerName, Ring[]> = {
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

/** Petals and leaves, put together into one shape. */
class Shape {
  private readonly position: number[] = [];
  private readonly tint: number[] = [];
  private readonly index: number[] = [];

  /** One that grows from the middle along +x, and looks up along +z. */
  petal({ from, long, wide, rises, bends, high = 0, widest, pointed, cups, waves = 0, turns = 0, inner, outer }: Omit<Ring, "many">, how: Matrix4, own = 0, shade = 1): void {
    const first = this.position.length / 3;
    let [out, up] = [from, high];
    const at = new Vector3();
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

  done(): BufferGeometry {
    const shape = new BufferGeometry();
    shape.setAttribute("position", new Float32BufferAttribute(this.position, 3));
    shape.setAttribute("color", new Float32BufferAttribute(this.tint, 3));
    shape.setAttribute("uv", new Float32BufferAttribute(new Float32Array((this.position.length / 3) * 2), 2));
    shape.setIndex(this.index);
    shape.computeVertexNormals();
    return shape;
  }
}

/** A petal or a leaf that lies by itself, in the light that is there. */
const lying = (): ShaderMaterial =>
  stuff({
    bothSides: true,
    vertexColors: true,
    surface: `
  albedo = vTint * (0.8 + 0.35 * noise3(vAt * 160.0));
  glows = silver(albedo * (mix(uHorizon, uZenith, 0.35) * 0.4 + uSunlight * 0.06)) + lightThrough(albedo, n, vAt) * 0.25;`,
  });

/** Where the head is, how large, and how it looks at whoever stands there. */
const HEAD = { x: 0.17, y: 0.275, radius: 0.285, up: -0.5, aside: 0.16 };
const STEM = { from: new Vector3(-0.5, 0.018, 0.05), by: new Vector3(-0.16, 0.03, 0.06), thick: 0.0115 };
/** An emptied head sinks this far. */
const SINKS = 0.11;

/** The one flower of the day. It lies on its stem, and in the evening its petals fall beside it. */
export class DayFlower implements Thing {
  readonly group = new Group();
  private readonly bends = new Group();
  private readonly head = new Mesh(new BufferGeometry(), petals());
  private readonly fallen = new Mesh(new BufferGeometry(), lying());
  private readonly stem: Mesh;
  private readonly heart = new Group();
  private readonly gold = stuff({ surface: `albedo = vec3(${GOLD.r.toFixed(2)}, ${GOLD.g.toFixed(2)}, ${GOLD.b.toFixed(2)}) * (0.7 + 0.5 * noise3(vAt * 700.0)); glows = albedo * 0.05 * uDay;` });
  private made = "";
  private down = 0;

  constructor() {
    const way = new CatmullRomCurve3([STEM.from, STEM.by, new Vector3(HEAD.x - 0.06, HEAD.y - 0.13, 0.03), new Vector3(HEAD.x, HEAD.y, -0.02)]);
    const green = new Shape();
    const leaf = { from: 0, rises: 0.5, bends: -0.62, widest: 0.45, pointed: 0.95, cups: 0.3, inner: LEAF, outer: LEAF.clone().multiplyScalar(1.5) };
    const at = (x: number, y: number, z: number, turn: number, tips: number): Matrix4 =>
      new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2 + tips)), new Vector3(1, 1, 1));
    green.petal({ ...leaf, long: 0.25, wide: 0.12 }, at(-0.24, 0.03, 0.06, 2.5, 0.2), 1);
    green.petal({ ...leaf, long: 0.22, wide: 0.11 }, at(-0.14, 0.04, 0.05, -0.75, 0.3), 2);
    this.stem = new Mesh(new TubeGeometry(way, 26, STEM.thick, 7), stuff({ surface: `albedo = vec3(${STALK.r}, ${STALK.g}, ${STALK.b}) * (0.7 + 0.6 * noise3(vAt * 240.0));` }));
    this.head.position.set(HEAD.x, HEAD.y, 0);
    this.head.scale.setScalar(HEAD.radius);
    this.head.rotation.set(HEAD.up, HEAD.aside, 0);
    this.head.add(this.heart);
    this.bends.position.copy(STEM.from);
    const fromThere = new Group();
    fromThere.position.copy(STEM.from).negate();
    fromThere.add(this.stem, new Mesh(green.done(), lying()), this.head);
    this.bends.add(fromThere);
    this.group.add(this.bends, this.fallen, footShadow(1.05, 0.42));
  }

  /** Is today's, of which so much has fallen, 0 to 1. Says whether another petal has just come down. */
  become(name: DayFlowerName, seed: number, gone: number): boolean {
    const random = seeded(seed);
    const rings = RINGS[name];
    const [on, off] = [new Shape(), new Shape()];
    let down = 0;
    const put: (() => void)[] = [];
    rings.forEach((ring, nth) => {
      const start = random() * Math.PI;
      for (let i = 0; i < ring.many; i += 1) {
        const turn = start + ((i + 0.22 * (random() - 0.5)) / ring.many) * 2 * Math.PI;
        const size = 0.93 + 0.14 * random();
        const [own, shade] = [random(), 0.9 + 0.2 * random()];
        const grown = { ...ring, long: ring.long * size, wide: ring.wide * size, rises: ring.rises + 0.12 * (random() - 0.5) };
        /* The outer petals go first. */
        const falls = 0.04 + (0.94 * (nth + random())) / rings.length;
        const [x, z, lies] = [random(), random(), random()];
        if (falls >= gone) {
          put.push(() => on.petal(grown, new Matrix4().makeRotationZ(turn), own, shade));
          continue;
        }
        down += 1;
        const where = new Matrix4().compose(new Vector3(-0.2 + 0.85 * x, 0.012 + 0.01 * lies, 0.04 + 0.2 * z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), lies * 2 * Math.PI).multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2)), new Vector3().setScalar(HEAD.radius));
        put.push(() => off.petal({ ...grown, from: -grown.long / 2, high: 0, rises: 0.16, bends: -0.3, turns: 0 }, where, own, shade * 0.9));
      }
    });
    const as = `${name} ${seed} ${down}`;
    if (as === this.made) return false;
    const isLater = this.made.startsWith(`${name} ${seed} `) && down > this.down;
    for (const one of put) one();
    this.head.geometry.dispose();
    this.fallen.geometry.dispose();
    this.head.geometry = on.done();
    this.fallen.geometry = off.done();
    this.fallen.visible = down > 0;
    if (!this.made.startsWith(`${name} `)) this.fillHeart(name);
    this.bends.rotation.z = -SINKS * gone;
    [this.made, this.down] = [as, down];
    return isLater;
  }

  private fillHeart(name: DayFlowerName): void {
    for (const part of this.heart.children) (part as Mesh).geometry.dispose();
    this.heart.clear();
    const grain = (size: number) => new SphereGeometry(size, 7, 6);
    const place = (shape: BufferGeometry, x: number, y: number, z: number): Mesh => {
      const part = new Mesh(shape, this.gold);
      part.position.set(x, y, z);
      this.heart.add(part);
      return part;
    };
    if (name === "lotus") {
      place(new CylinderGeometry(0.15, 0.09, 0.16, 20), 0, 0, 0.1).rotation.x = Math.PI / 2;
      for (let i = 0; i < 18; i += 1) place(grain(0.026), Math.cos(i * 2.4) * 0.21, Math.sin(i * 2.4) * 0.21, 0.13 + 0.05 * (i % 3));
    }
    if (name === "hibiscus") {
      place(new CylinderGeometry(0.022, 0.034, 0.78, 8), 0, 0, 0.42).rotation.x = Math.PI / 2;
      for (let i = 0; i < 22; i += 1) place(grain(0.026), Math.cos(i * 2.4) * 0.062, Math.sin(i * 2.4) * 0.062, 0.48 + 0.016 * i);
    }
  }

  be({ near }: Mood, { time, breath, gust }: Life): void {
    this.head.rotation.z = 0.035 * Math.sin(time * 0.7) + 0.1 * gust;
    this.head.rotation.x = HEAD.up + 0.03 * breath - 0.12 * near;
    this.head.position.y = HEAD.y + 0.006 * breath + 0.02 * near;
  }
}

