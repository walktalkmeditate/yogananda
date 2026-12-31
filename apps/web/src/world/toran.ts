import type { Point } from "@yogananda/core";
import { Group } from "three";
import { type Strand, Strung } from "./strung.ts";
import { tiesAlong } from "./ties.ts";
import type { Eye } from "./window-camera.ts";

/** How far apart its loops are tied, how low each hangs, how large its flowers are, and how long the tassel at each tie is, in window heights. */
const [LOOP, SAGS, SIZE, TASSEL] = [0.15, 0.034, 0.0098, 0.05];
/** Enough for the widest screens there are, 32 by 9. */
const [MOST, MOST_LEAVES] = [900, 300];
/** How far down it reaches from the line it is tied to: the loop, and a leaf below that. */
export const REACHES = SAGS + 2.7 * SIZE;

const loopBetween = ([ax, ay]: Point, [bx, by]: Point): Point[] =>
  Array.from({ length: 61 }, (_, i): Point => {
    const t = i / 60;
    return [ax + (bx - ax) * t, ay + (by - ay) * t - SAGS * 4 * t * (1 - t)];
  });

/** Flowers and leaves in loops, as are hung over a door or an altar on a good day. */
export class Toran {
  readonly group = new Group();
  private readonly flowers: Strung;
  private readonly leaves: Strung | undefined;

  constructor(flower: string, leaf: string | undefined, seed: number) {
    this.flowers = new Strung(flower, seed, MOST);
    this.leaves = leaf ? new Strung(leaf, seed + 1, MOST_LEAVES) : undefined;
    this.group.add(this.flowers.mesh, ...(this.leaves ? [this.leaves.mesh] : []));
  }

  /** Hangs it along lines in the window, `at` so far before the pictures. */
  hang(lines: Point[][], wide: number, at: number): void {
    const all = lines.filter(({ length }) => length > 1).map((line) => tiesAlong(line, LOOP));
    const loops = all.flatMap((ties) => ties.slice(1).map((tie, i): Strand => ({ points: loopBetween(ties[i]!, tie), size: SIZE, isTiedAtBoth: true })));
    const tassels = all.flat().map(([x, y]): Strand => ({ points: Array.from({ length: 20 }, (_, i): Point => [x, y - (TASSEL * i) / 19]), size: SIZE * 0.86, isTiedAtBoth: false }));
    this.flowers.hang([...loops, ...tassels], wide, at, 0.35);
    this.leaves?.hang(loops, wide, at - 0.004, 0.35);
  }

  step(eye: Eye, wide: number, seconds: number): void {
    this.flowers.step(eye, wide, seconds);
    this.leaves?.step(eye, wide, seconds);
  }
}
