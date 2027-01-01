import type { Point } from "@yogananda/core";
import { Group } from "three";
import { across, middle, type Pane, tall } from "./layout.ts";
import { type Strand, Strung } from "./strung.ts";
import type { Eye } from "./window-camera.ts";

/** How large a flower is and how far before the picture it hangs, as shares of the picture's width. */
const [SIZE, BEFORE] = [0.054, 0.085];
const MOST = 110;
/** How far it swings goes by its size: a picture this wide, in window heights, has one that swings as far as the air takes it. */
const SWINGS_FREELY = 0.5;

/** The way the strings hang, in the picture's own measure: 1 wide, with its foot at 0. A long one over the frame's shoulders, and a short one down each side. */
function strands(high: number): Strand[] {
  const loop = Array.from({ length: 241 }, (_, i): Point => {
    const turn = Math.PI * (1 - i / 240);
    return [0.548 * Math.cos(turn), high * (0.59 - 0.555 * Math.sin(turn) ** 0.6)];
  });
  const side = (x: number): Strand => ({
    points: Array.from({ length: 60 }, (_, i): Point => [x + 0.012 * Math.sin(i / 9), high * (0.6 - 0.0037 * i)]),
    size: SIZE * 0.72,
    isTiedAtBoth: false,
  });
  return [side(-0.585), side(0.585), { points: loop, size: SIZE, isTiedAtBoth: true }];
}

/** A garland of fresh flowers around a picture, new each day. */
export class Garland {
  readonly group = new Group();
  private readonly flowers: Strung;
  private hung = "";

  constructor(flower: string, seed: number, shed: (at: Point, pace: Point) => void) {
    this.flowers = new Strung(flower, seed, MOST, shed);
    this.group.add(this.flowers.mesh);
  }

  /** Strings it around a picture. */
  hang(pane: Pane, wide: number): void {
    const as = [pane.left, pane.right, pane.top, pane.bottom, wide].map((v) => v.toFixed(4)).join();
    if (as === this.hung) return;
    this.hung = as;
    const unit = across(pane);
    const around = strands(tall(pane) / unit).map((strand): Strand => ({ ...strand, size: strand.size * unit, points: strand.points.map(([x, y]) => [middle(pane) + x * unit, pane.bottom + y * unit]) }));
    this.flowers.hang(around, wide, unit * BEFORE, Math.min(1, unit / SWINGS_FREELY));
  }

  step(eye: Eye, wide: number, seconds: number): void {
    this.flowers.step(eye, wide, seconds);
  }
}
