import { company, type Flame, type Near, type Point } from "@yogananda/core";
import { aFlame, room } from "../scenes/room.ts";
import type { Burning } from "./fire.ts";

/** Where a lamp's flame stands: the foot of it in the place, how large it is, and how far it has been lit. A large one lights what is around it, and warms the air. */
export interface Wick {
  x: number;
  y: number;
  z: number;
  size: number;
  lit: number;
  reach?: number;
  power?: number;
  /** Which of the row's flames it is, if its place in the row can change. */
  own?: number;
}

/** A row of flames. The air in the window blows each of them, each has a nature of its own, and those that are near each other feel it. */
export class Flames {
  private readonly all: Flame[] = [];
  /** A spark is spat at this point of the window. */
  spat?: (at: Point) => void;

  /** `seed` is the first one's, so that no two rows are alike. */
  constructor(private readonly seed = 1) {}

  private seedOf(i: number): number {
    return this.seed + i * 3;
  }

  flame(i: number): Flame {
    return (this.all[i] ??= aFlame(this.seedOf(i)));
  }

  /** `at` is where each is seen in the window, in window heights from its middle. */
  burn(wicks: Wick[], at: { x: number; y: number }[], wide: number, seconds: number): Burning[] {
    const blowing = room.from(0, 0);
    const near = wicks.map(({ size, lit, own }, i): Near => ({ x: at[i]!.x + wide / 2, y: 0.5 - at[i]!.y, size: size * Math.min(1, lit), sway: this.flame(own ?? i).sway }));
    const isMain = wicks.some(({ reach }) => reach);
    if (isMain) room.lamps = near.filter(({ size }) => size > 0);
    return wicks.map((wick, i): Burning => {
      const own = wick.own ?? i;
      const [flame, { x, y }] = [this.flame(own), near[i]!];
      const up = y - wick.size * 0.6;
      if (seconds) {
        const others = near.filter((_, other) => other !== i);
        flame.step(blowing.at(x, up), seconds, { calm: room.calm, beside: company(near[i]!, room.held ? [...others, room.held] : others) });
        if (wick.reach) room.warm(x * room.high, (up - wick.size * 0.4) * room.high, 0.3 * wick.lit, seconds);
        if (flame.spits && wick.lit > 0.9) this.spat?.([x, y - wick.size * 0.2]);
      }
      return { ...wick, lean: flame.lean, height: flame.height, glow: flame.glow, wisp: flame.wisp, seed: this.seedOf(own), wick: isMain };
    });
  }

  flare(): void {
    this.all.forEach((flame) => flame.flare());
  }
}
