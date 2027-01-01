import { breath } from "@yogananda/core";
import { room } from "../scenes/room.ts";
import { air } from "./air.ts";

/** What moves a thing that nobody touches: the time, the breath that all of them share, and the air where it lies. */
export interface Life {
  time: number;
  /** How far in the breath is, 0 to 1. */
  breath: number;
  /** How hard the air blows here, and which way across, about -1 to 1. */
  gust: number;
  /** How much of its own small movement it has. Around someone who sits still only the breath is left. */
  awake: number;
}

const [BLOWS, FOLLOWS_S] = [7, 0.28];

/** Feels the air at each of an altar's things. */
export class Alive {
  private readonly gusts = new Map<string, number>();

  /** `x` and `y` are in window heights from the window's upper left corner. Nothing passes in a still picture. */
  at(thing: string, x: number, y: number, passed: number): Life {
    const time = air.uTime.value;
    const [across, down] = room.from(0, 0).at(x, y);
    const blows = Math.max(-1, Math.min(1, (across - down * 0.4) * BLOWS));
    const before = this.gusts.get(thing) ?? 0;
    const gust = passed ? before + (blows - before) * (1 - Math.exp(-passed / FOLLOWS_S)) : 0;
    this.gusts.set(thing, gust);
    return { time, breath: breath(time), gust, awake: 1 - air.uCalm.value };
  }
}
