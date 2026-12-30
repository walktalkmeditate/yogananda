import { Flame } from "@yogananda/core";
import { room } from "../scenes/room.ts";
import type { Burning } from "./fire.ts";

/** Where a lamp's flame stands: the foot of it in the place, how large it is, and how far it has been lit. */
export interface Wick {
  x: number;
  y: number;
  z: number;
  size: number;
  lit: number;
  reach: number;
  power: number;
}

/** The altar's own flames. The air in the window blows each of them. */
export class Flames {
  readonly all: Flame[];

  constructor(many: number) {
    this.all = Array.from({ length: many }, () => new Flame());
  }

  /** `at` is where each is seen in the window, in window heights from its middle. */
  burn(wicks: Wick[], at: { x: number; y: number }[], wide: number, seconds: number): Burning[] {
    const blowing = room.from(0, 0);
    return wicks.map((wick, i): Burning => {
      const flame = this.all[i]!;
      const [x, y] = [at[i]!.x + wide / 2, 0.5 - at[i]!.y - wick.size * 0.6];
      if (seconds) {
        flame.step(blowing.at(x, y), seconds);
        room.warm(x * room.high, (y - wick.size * 0.4) * room.high, 0.3 * wick.lit, seconds);
      }
      return { ...wick, lean: flame.lean, height: flame.height, seed: i * 3 + 1, wick: true };
    });
  }

  flare(): void {
    this.all.forEach((flame) => flame.flare());
  }
}
