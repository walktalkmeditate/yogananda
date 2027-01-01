import { type Point, Rope } from "@yogananda/core";
import { Color, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, Quaternion, Vector3 } from "three";
import { room } from "../scenes/room.ts";
import { seeded } from "../scenes/drawing.ts";
import { type Bloom, BLOOMS, grown } from "./blooms.ts";
import { petals } from "./petals.ts";
import { type Eye, seenAt } from "./window-camera.ts";

/** A flower that swings faster than this now and then loses a petal, in window heights a second. */
const [FALLS_AT, FALLS_OFTEN] = [0.42, 0.5];

/** A string of flowers as it hangs in still air, from the window's middle and up, in window heights. */
export interface Strand {
  points: Point[];
  size: number;
  /** Whether it is tied at both of its ends, or only where it begins. */
  isTiedAtBoth: boolean;
}

interface Flower {
  at: Point;
  size: number;
  turn: Quaternion;
  tint: Color;
}

function strung({ points, size }: Strand, { apart, lies = false, hangs = false, varied = false }: Bloom, random: () => number): Flower[] {
  const flowers: Flower[] = [];
  let walked = size;
  for (let i = 1; i < points.length; i += 1) {
    const [[x, y], [px, py]] = [points[i]!, points[i - 1]!];
    walked += Math.hypot(x - px, y - py);
    if (walked < size * apart) continue;
    walked = 0;
    const drift = () => (random() - 0.5) * size * 0.3;
    const along = Math.atan2(y - py, x - px);
    flowers.push({
      at: [x + drift(), y + drift()],
      size: size * (0.92 + 0.24 * random()),
      turn: new Quaternion().setFromEuler(new Euler(0.6 * (random() - 0.5), 0.6 * (random() - 0.5), hangs ? 0.3 * (random() - 0.5) : lies ? along + 0.5 * (random() - 0.5) : random() * 6.28, "XYZ")),
      tint: new Color().setScalar(0.86 + 0.28 * random()).multiply(new Color(1, varied ? 0.8 + 0.5 * random() : 1, 1)),
    });
  }
  return flowers;
}

/** Flowers of one kind on strings, which the air in the window moves. */
export class Strung {
  readonly mesh: InstancedMesh;
  private strings: { flowers: Flower[]; home: Point[]; rope: Rope }[] = [];
  private at = 0;
  private loose = 1;

  constructor(
    private readonly flower: string,
    private readonly seed: number,
    private readonly most: number,
    private readonly shed?: (at: Point, pace: Point) => void,
  ) {
    this.mesh = new InstancedMesh(grown(flower, seed), petals(), most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  /** Hangs the strings `at` so far before the pictures. `loose` is how far they swing, 0 to 1. */
  hang(strands: Strand[], wide: number, at: number, loose: number): void {
    const random = seeded(this.seed);
    const bloom = BLOOMS[this.flower] ?? BLOOMS["marigold"]!;
    this.strings = strands.map((strand) => {
      const flowers = strung(strand, bloom, random);
      /* The air is measured from the window's upper left corner, with down as more. */
      const home = flowers.map(({ at: [x, y] }): Point => [x + wide / 2, 0.5 - y]);
      return { flowers, home, rope: new Rope(home, strand.isTiedAtBoth ? [0, flowers.length - 1] : [0]) };
    });
    let nth = 0;
    for (const { flowers } of this.strings) for (const { tint } of flowers) if (nth < this.most) this.mesh.setColorAt(nth++, tint);
    this.mesh.count = nth;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.at = at;
    this.loose = loose;
  }

  step(eye: Eye, wide: number, seconds: number): void {
    const blowing = room.from(0, 0);
    const [matrix, place, size] = [new Matrix4(), new Vector3(), new Vector3()];
    let nth = 0;
    for (const { rope, home, flowers } of this.strings) {
      if (seconds) rope.step(blowing, seconds);
      flowers.forEach((flower, i) => {
        if (nth >= this.most) return;
        const [[hx, hy], [mx, my]] = [home[i]!, rope.at(i)];
        const [x, y] = [hx + (mx - hx) * this.loose, hy + (my - hy) * this.loose];
        const { x: ax, y: ay } = seenAt({ x: x - wide / 2, y: 0.5 - y }, this.at, eye);
        matrix.compose(place.set(ax, ay, this.at), flower.turn, size.setScalar(flower.size));
        this.mesh.setMatrixAt(nth++, matrix);
        const pace = seconds ? rope.speed(i) : 0;
        if (pace > FALLS_AT && Math.random() < pace * FALLS_OFTEN * seconds) this.shed?.([x, y], blowing.at(x, y));
      });
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
