import type { Flame, Point } from "@yogananda/core";
import type { Group, Object3D } from "three";
import type { Burning } from "./fire.ts";
import type { Incense } from "./incense.ts";
import type { Window } from "./layout.ts";
import type { Loosened } from "./taken.ts";
import type { Telling } from "./telling.ts";
import type { Eye } from "./window-camera.ts";

/** The burning end of a stick of incense: where the window shows it, from its upper left corner, and how far before the pictures it is. */
export interface Tip {
  at: Point;
  z: number;
}

/** What an altar gives back after each step: its flames, where its incense smokes, and where petals come to rest. */
export interface Stepped {
  burning: Burning[];
  tip: Tip | undefined;
  floor: number;
}

/** An altar of stone and brass, which stands where the page lays it out. */
export interface Stand {
  readonly group: Group;
  readonly petal: string;
  /** Whether lamps a visitor sets stand on the altar itself. */
  readonly hosts: boolean;
  /** Whether nothing stands before the land, so that all of it down to the window's lower edge is seen. */
  readonly bare?: boolean;
  /** What stands somewhere else, or not at all, on another day. */
  readonly todays?: Object3D;
  /** The incense that times a sitting, where there is one. */
  readonly incense?: Incense;
  /** The heart of the day's flower, and how wide the flower is, where there is one. */
  readonly heart?: { x: number; y: number; z: number; wide: number } | undefined;
  /** What has come loose from the flower that was given here, for the land to take. */
  readonly loosened?: Loosened | undefined;
  /** Whether the sky can be seen at this point of the window, in window heights from its middle. */
  isFree?(x: number, y: number): boolean;
  /** Measures the page again and sets everything out. */
  setOut(window: Window, eye: Eye): void;
  step(telling: Telling, passed: number): Stepped;
  flame(i: number): Flame;
  flare(): void;
  /** Waits for its pictures. */
  ready(): Promise<void>;
  /** Gives back what only this altar has. */
  discard(): void;
  /** A petal comes loose from a garland. */
  shed?: (at: Point, pace: Point) => void;
  /** The ghee in a lamp spits a spark, at this point of the window. */
  spit?: (at: Point) => void;
}
