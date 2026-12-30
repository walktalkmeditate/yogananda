import type { Group } from "three";
import type { Facing, Weather } from "../air.ts";
import type { Burning } from "../fire.ts";
import type { Water } from "../water.ts";

/** What a land is told on every frame. */
export interface Now {
  time: number;
  /** Seconds since the last picture. */
  passed: number;
  day: number;
  stars: number;
  lamps: number;
  month: number;
  /** How long the visitor has been still, in seconds. */
  still: number;
}

/** The country behind an altar. */
export interface Land {
  readonly group: Group;
  readonly water?: Water;
  readonly facing: Facing;
  readonly weather: Weather;
  readonly moon: { turned: number; high: number };
  /** Moves its parts to suit the window's shape, and says how high in the window its horizon is, from -0.5 to 0.5. */
  fit(wide: number): number;
  /** Fires of its own, as they burn just now. */
  burning?(now: Now): Burning[];
  step?(now: Now): void;
}
