import { BufferGeometry, Color, Float32BufferAttribute } from "three";
import { seeded } from "../scenes/drawing.ts";

/** One ring of petals: how far out it begins, how long and wide its petals are, how steeply they rise, and how they bend from there. */
interface Ring {
  many: number;
  from: number;
  long: number;
  wide: number;
  rises: number;
  bends: number;
  color: Color;
  /** How pointed a petal is, from 0 for round to 1. */
  pointed?: number;
  high?: number;
}

const color = (r: number, g: number, b: number) => new Color(r, g, b);

/** Builds a flower a unit in radius that looks along +z, petal by petal. */
class Growing {
  private readonly position: number[] = [];
  private readonly tint: number[] = [];
  private readonly index: number[] = [];

  constructor(private readonly random: () => number) {}

  petal(turn: number, { from, long, wide, rises, bends, color: { r, g, b }, pointed = 0.2, high = 0 }: Omit<Ring, "many">, center: [number, number] = [0, 0], size = 1): void {
    const rows = 4;
    const at = this.position.length / 3;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    let [out, up] = [from, high];
    for (let i = 0; i < rows; i += 1) {
      const t = i / (rows - 1);
      const half = (wide / 2) * (i === 0 ? 0.42 : i === rows - 1 ? 0.62 * (1 - pointed) : 1 - 0.28 * pointed * (i - 1));
      const angle = rises + bends * t;
      if (i) {
        out += (Math.cos(angle) * long) / (rows - 1);
        up += (Math.sin(angle) * long) / (rows - 1);
      }
      const shade = 0.5 + 0.55 * t;
      for (const side of [-1, 1]) {
        const cup = 0.12 * wide * Math.abs(side) * (1 - t * 0.5);
        this.position.push(center[0] + (out * cos - side * half * sin) * size, center[1] + (out * sin + side * half * cos) * size, (up + cup) * size);
        this.tint.push(r * shade, g * shade, b * shade);
      }
      if (i) {
        const k = at + i * 2;
        this.index.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
      }
    }
  }

  rings(rings: Ring[], center?: [number, number], size?: number): this {
    for (const { many, ...how } of rings) {
      const first = this.random() * 6;
      for (let i = 0; i < many; i += 1) {
        const loose = () => 0.86 + 0.28 * this.random();
        this.petal(first + ((i + 0.3 * (this.random() - 0.5)) / many) * 2 * Math.PI, { ...how, long: how.long * loose(), wide: how.wide * loose(), rises: how.rises + 0.16 * (this.random() - 0.5) }, center, size);
      }
    }
    return this;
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

const LEAF = color(0.05, 0.1, 0.03);

export interface Bloom {
  grow(on: Growing): Growing;
  /** How far one is from the next, in radii, and whether it lies along the string instead of facing out. */
  apart: number;
  lies?: boolean;
  /** Whether it hangs straight down from the string. */
  hangs?: boolean;
  /** Whether some are yellower than others. */
  varied?: boolean;
}

const bell = (pink: Color): Ring[] => [
  { many: 5, from: 0.05, long: 0.42, wide: 0.3, rises: 0.95, bends: -1.1, color: pink },
];

export const BLOOMS: Record<string, Bloom> = {
  marigold: {
    apart: 1.24,
    varied: true,
    grow: (on) =>
      on.rings([
        { many: 12, from: 0.3, long: 0.7, wide: 0.44, rises: -0.12, bends: -0.3, color: color(0.82, 0.25, 0.008) },
        { many: 11, from: 0.24, long: 0.6, wide: 0.4, rises: 0.3, bends: -0.3, high: 0.1, color: color(0.9, 0.31, 0.01) },
        { many: 9, from: 0.16, long: 0.5, wide: 0.36, rises: 0.66, bends: -0.35, high: 0.2, color: color(0.95, 0.38, 0.014) },
        { many: 7, from: 0.06, long: 0.42, wide: 0.32, rises: 1, bends: -0.3, high: 0.3, color: color(0.98, 0.45, 0.02) },
      ]),
  },
  rose: {
    apart: 1.34,
    grow: (on) =>
      on.rings([
        { many: 3, from: 0.5, long: 0.8, wide: 0.42, rises: -0.1, bends: -0.2, color: LEAF, pointed: 0.7 },
        { many: 6, from: 0.24, long: 0.76, wide: 0.86, rises: 0.35, bends: -0.75, color: color(0.42, 0.018, 0.04) },
        { many: 5, from: 0.2, long: 0.62, wide: 0.76, rises: 0.85, bends: -0.7, high: 0.08, color: color(0.5, 0.022, 0.05) },
        { many: 5, from: 0.13, long: 0.52, wide: 0.6, rises: 1.15, bends: -0.5, high: 0.14, color: color(0.56, 0.03, 0.06) },
        { many: 4, from: 0.05, long: 0.46, wide: 0.4, rises: 1.4, bends: -0.3, high: 0.18, color: color(0.6, 0.04, 0.07) },
      ]),
  },
  jasmine: {
    apart: 1.05,
    grow: (on) =>
      on.rings([
        { many: 6, from: 0.08, long: 0.92, wide: 0.4, rises: 0.3, bends: -0.5, color: color(0.95, 0.93, 0.84), pointed: 0.75 },
        { many: 5, from: 0.05, long: 0.5, wide: 0.28, rises: 0.75, bends: -0.4, high: 0.06, color: color(1, 0.98, 0.88), pointed: 0.6 },
        { many: 3, from: 0.01, long: 0.16, wide: 0.12, rises: 1.3, bends: 0, high: 0.1, color: color(0.7, 0.5, 0.1) },
      ]),
  },
  olive: {
    apart: 1.0,
    lies: true,
    grow(on) {
      for (const side of [-1, 1]) {
        on.petal(side * 0.62, { from: 0.05, long: 1.35, wide: 0.42, rises: 0.32, bends: -0.4, color: color(0.17, 0.22, 0.09), pointed: 0.92 });
        on.petal(side * 1.05, { from: 0.05, long: 1.1, wide: 0.36, rises: 0.55, bends: -0.5, color: color(0.23, 0.28, 0.14), pointed: 0.92 });
      }
      return on.rings([{ many: 6, from: 0.02, long: 0.2, wide: 0.2, rises: 1.1, bends: 0.9, color: color(0.05, 0.05, 0.03) }], [0.5, 0.02]);
    },
  },
  rhododendron: {
    apart: 1.36,
    grow(on) {
      on.rings([{ many: 4, from: 0.3, long: 0.95, wide: 0.4, rises: -0.05, bends: -0.3, color: LEAF, pointed: 0.6 }]);
      for (let i = 0; i < 7; i += 1) {
        const turn = (i / 6) * 2 * Math.PI;
        on.rings(bell(color(0.62, 0.05 + 0.02 * (i % 3), 0.11)), i < 6 ? [Math.cos(turn) * 0.5, Math.sin(turn) * 0.5] : [0, 0], i < 6 ? 0.92 : 1.05);
      }
      return on;
    },
  },
  /** Dark leaves with points, and red berries. */
  holly: {
    apart: 0.92,
    lies: true,
    grow(on) {
      for (const [turn, long] of [[0.75, 1.25], [-0.75, 1.25], [2.5, 1.05], [-2.5, 1.05]] as const) {
        const green = color(0.02 + 0.016 * long, 0.14, 0.04);
        on.petal(turn, { from: 0.08, long, wide: 0.52, rises: 0.34, bends: -0.5, color: green, pointed: 0.95 });
        for (const off of [-0.34, 0.34]) on.petal(turn + off, { from: 0.3, long: long * 0.62, wide: 0.3, rises: 0.3, bends: -0.45, color: green, pointed: 0.98 });
      }
      for (const at of [[0.12, 0.16], [-0.2, 0.02], [0.1, -0.2]] as [number, number][]) on.rings([{ many: 6, from: 0.02, long: 0.26, wide: 0.24, rises: 1.15, bends: 0.95, high: 0.2, color: color(0.62, 0.012, 0.015) }], at);
      return on;
    },
  },
  /** One leaf of a mango tree, as they hang over a door on a good day. */
  mango: {
    apart: 2.5,
    hangs: true,
    grow(on) {
      on.petal(-Math.PI / 2, { from: 0.1, long: 2.7, wide: 0.74, rises: 0.12, bends: -0.24, color: color(0.06, 0.15, 0.03), pointed: 0.93 });
      return on;
    },
  },
};

export const grown = (name: string, seed: number): BufferGeometry => (BLOOMS[name] ?? BLOOMS["marigold"]!).grow(new Growing(seeded(seed))).done();
