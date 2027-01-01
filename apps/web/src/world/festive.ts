import type { Point } from "@yogananda/core";
import { Group } from "three";
import { FRAME } from "./altar-stone.ts";
import type { Worn } from "./dress.ts";
import type { Burning } from "./fire.ts";
import { Flames } from "./flames.ts";
import { across, middle, type Pane, tall } from "./layout.ts";
import { archEdge, crowned } from "./stone.ts";
import type { Lying } from "./strewn.ts";
import { type Strand, Strung } from "./strung.ts";
import { Toran } from "./toran.ts";
import { VESSELS } from "./vessels.ts";
import { type Eye, seenFrom } from "./window-camera.ts";

/** How large a wreath's flowers are and how far before its picture they are, as shares of the picture's width. */
const [WREATH, BEFORE] = [0.043, 0.09];
const MOST_IN_WREATH = 120;
/** How often a petal falls, in seconds. */
const FALLS_EVERY_S = 2.6;

/** What an altar has on a day that is kept, besides its cloth and its garlands. */
export interface Setting {
  /** The pictures whose day it is, in the order of their wreaths. */
  wreathed: Pane[];
  /** The lines that the toran is tied along, and how far they are before the pictures. */
  lines: Point[][];
  at: number;
  /** Where small lamps stand. */
  lamps: Lying[];
  /** From where to where across petals may fall, so that none is ever over a face. */
  clear?: [from: number, to: number];
  wide: number;
}

/** Around the upper part of a picture's frame, from one of its shoulders over the crown to the other. */
function around(pane: Pane): Strand {
  const unit = across(pane);
  const high = tall(pane) / unit;
  const out = crowned(FRAME);
  const points = archEdge(1, high, 160)
    .filter(({ at: [, y] }) => y > high * 0.6)
    .map(({ at: [x, y], out: [ox, oy], along }): Point => [middle(pane) + (x + ox * out(along) * 0.72) * unit, pane.bottom + (y + oy * out(along) * 0.72) * unit]);
  return { points, size: WREATH * unit, isTiedAtBoth: true };
}

export class Festive {
  readonly group = new Group();
  private readonly toran: Toran | undefined;
  private readonly wreaths: Strung[];
  private readonly cups: Group[] = [];
  private readonly flames = new Flames(90);
  private lamps: Lying[] = [];
  private clear: Setting["clear"];

  constructor(private readonly worn: Worn, wreaths: string[], seed: number) {
    this.toran = worn.toran && new Toran(worn.toran.flower, worn.toran.leaf, seed);
    this.wreaths = wreaths.map((flower, i) => new Strung(flower, seed + 5 + i, MOST_IN_WREATH));
    if (this.toran) this.group.add(this.toran.group);
    for (const { mesh } of this.wreaths) this.group.add(mesh);
  }

  setOut({ wreathed, lines, at, lamps, clear, wide }: Setting): void {
    this.clear = clear;
    this.toran?.hang(lines, wide, at);
    this.wreaths.forEach((wreath, i) => wreath.hang([around(wreathed[i]!)], wide, across(wreathed[i]!) * BEFORE, 0.12));
    this.lamps = this.worn.lamps ? lamps : [];
    while (this.cups.length < this.lamps.length) {
      const cup = VESSELS.cup().group;
      this.cups.push(cup);
      this.group.add(cup);
    }
    this.cups.forEach((cup, i) => {
      const lamp = this.lamps[i];
      cup.visible = lamp !== undefined;
      if (!lamp) return;
      cup.position.set(lamp.x, lamp.y, lamp.z);
      cup.scale.setScalar(lamp.size);
    });
  }

  /** Its lamps are lit when the altar's are. Petals fall now and then, except around someone who sits still. */
  step(eye: Eye, wide: number, lit: number, passed: number, awake: number, shed?: (at: Point, pace: Point) => void): Burning[] {
    this.toran?.step(eye, wide, passed);
    this.wreaths.forEach((wreath) => wreath.step(eye, wide, passed));
    if (this.clear && Math.random() < (passed * awake) / FALLS_EVERY_S) {
      const [from, to] = this.clear;
      shed?.([from + Math.random() * (to - from) + wide / 2, -0.01], [0, 0.03]);
    }
    return this.flames.burn(this.lamps.map((lamp) => ({ ...lamp, lit: Math.min(1, lit) })), this.lamps.map((lamp) => seenFrom(lamp, eye)), wide, passed);
  }
}
