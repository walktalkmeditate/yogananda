import type { Flame, Point } from "@yogananda/core";
import type { Group } from "three";
import type { Burning } from "./fire.ts";
import type { Window } from "./layout.ts";
import type { Telling } from "./telling.ts";
import type { Eye } from "./window-camera.ts";

/** What an altar gives back after each step: its flames, where its incense smokes, and where petals come to rest. */
export interface Stepped {
  burning: Burning[];
  tip: Point | undefined;
  floor: number;
}

/** An altar of stone and brass, which stands where the page lays it out. */
export interface Stand {
  readonly group: Group;
  readonly petal: string;
  /** Whether lamps a visitor sets stand on the altar itself. */
  readonly hosts: boolean;
  /** Measures the page again and sets everything out. */
  setOut(window: Window, eye: Eye): void;
  step(telling: Telling, passed: number): Stepped;
  flame(i: number): Flame;
  flare(): void;
}
