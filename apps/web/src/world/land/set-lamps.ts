import { type Afloat, OFFERED_AT_MOST, type Point } from "@yogananda/core";
import { Group } from "three";
import type { Burning } from "../fire.ts";
import { type Vessel, VESSELS } from "../vessels.ts";
import type { Now, Spot3 } from "./land.ts";

interface How {
  /** Where a lamp stands that wasn't carried, the first in the best place, and where one stands that was let go somewhere. */
  places(now: Now): Spot3[];
  at(where: Point): Spot3;
  size: number;
  /** What it stands in, if not in a clay cup. */
  vessel?: () => Vessel;
  /** How far its light reaches, if it lights what is around it. */
  reach?: number;
  power?: number;
  /** Moves it a little, as the water does. */
  moves?(at: Spot3, slot: number, age: number, time: number): Spot3;
}

/** Places on a level by how far across the view they are, from -1 to 1, and how far off, so that they are in view in any window. */
export const inView =
  (y: number, places: [across: number, z: number][]) =>
  ({ wide, eye }: Now): Spot3[] =>
    places.map(([across, z]) => ({ x: (across * wide * (1 - z / eye.far)) / 2, y, z }));

/** The lamps a visitor has set in a land. Each comes down where it was let go, and burns there. */
export class SetLamps {
  readonly group = new Group();
  private readonly cups: Group[];

  constructor(private readonly how: How) {
    this.cups = Array.from({ length: OFFERED_AT_MOST }, () => (how.vessel ?? VESSELS.cup)().group);
    this.group.add(...this.cups);
    this.cups.forEach((cup) => (cup.visible = false));
  }

  /** Where each stands just now. */
  standing(lamps: Afloat[], now: Now): (Spot3 & { age: number })[] {
    const { places, at, moves } = this.how;
    const own = places(now);
    return lamps.map(({ slot, where, age }) => {
      const spot = where ? at(where) : own[slot % own.length]!;
      return { ...(moves?.(spot, slot, age, now.time) ?? spot), age };
    });
  }

  burning(lamps: Afloat[], now: Now): Burning[] {
    const { size, reach, power } = this.how;
    const standing = this.standing(lamps, now);
    this.cups.forEach((cup, i) => (cup.visible = i < standing.length));
    return standing.map(({ x, y, z, age }, i): Burning => {
      const lands = 1 - Math.exp(-age * 2.2);
      const cup = this.cups[i]!;
      const foot = y + size * 0.33 + (1 - lands) * size * 1.5;
      cup.position.set(x, foot, z);
      cup.scale.setScalar(size);
      return { x, y: foot, z, size, lean: 0.12 * Math.sin(now.time * 0.9 + i * 2), height: 1, lit: Math.min(1, 0.3 + age), seed: i * 7 + 3, ...(reach && { reach, power: power ?? 1 }) };
    });
  }
}
