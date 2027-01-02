import type { Afloat, Point } from "@yogananda/core";
import type { Group } from "three";
import type { Facing, Weather } from "../air.ts";
import type { Burning } from "../fire.ts";
import type { Story } from "../telling.ts";
import type { From } from "../loose.ts";
import type { Water } from "../water.ts";
import type { Eye, MoonSeen } from "../window-camera.ts";

/** What a land is told on every frame. */
export interface Now {
  time: number;
  /** Seconds since the last picture. Nothing in a still one. */
  passed: number;
  day: number;
  stars: number;
  lamps: number;
  month: number;
  /** How long the visitor has been still, in seconds. */
  still: number;
  feast: boolean;
  wide: number;
  eye: Eye;
}

/** A place in a land, as a point of its own space. */
export interface Spot3 {
  x: number;
  y: number;
  z: number;
}

/** A petal that a land has taken: where it is, how it is turned, how wildly it tumbles there, 0 to 1, and how large it is. */
export interface Adrift extends Spot3 {
  turn: number;
  tumbles: number;
  size: number;
}

/** The country behind an altar. */
export interface Land {
  readonly group: Group;
  readonly water?: Water;
  readonly facing: Facing;
  readonly weather: Weather;
  /** Where the moon is seen. Where there is none, it shines from behind the visitor. */
  readonly moon?: MoonSeen;
  /** Where it is seen behind the voice, if not where it is in the other places. */
  readonly aside?: MoonSeen;
  readonly snow?: boolean;
  /** Moves its parts to suit the window's shape, how far the eye is from it, and whether no altar hides its foreground. Says how high in the window its horizon is, from -0.5 to 0.5. */
  fit(wide: number, far: number, bare: boolean): number;
  step?(now: Now): void;
  /** Fires of its own, and the lamps this visitor has set here, as they burn just now. */
  burning?(now: Now, offered: Afloat[]): Burning[];
  /** An open fire that throws sparks. */
  blaze?(): Spot3 | undefined;
  /** Small lights in the air, in window heights from the upper left corner. */
  glimmers?(now: Now): From["glimmers"];
  /** The places that have a story. */
  spots?(now: Now): Record<string, Spot3>;
  /** Where a lamp let go here would stand, as this land measures it. */
  landing?(at: Touch): Point | undefined;
  /** Where the newest lamp a visitor set stands, whose light has a story too. */
  lampStands?(now: Now, offered: Afloat[]): Spot3 | undefined;
  /** The visitor touches the land at this point of it. Whether it holds the hand there. */
  touch?(at: Touch): boolean;
  /** Does what there is to find here, for someone who presses a button instead. */
  secret?(): void;
  /** Where a petal of the flower that was given here has come to by now. In the evening the land takes them, each in its turn. */
  takes?(nth: number, now: Now): Adrift;
  /** What the altar should say just now, once. */
  says?(): string | undefined;
  /** Gives back the photographs that only this land has. */
  letGo?(): void;
  /** How far everything here has melted into light, 0 to 1. */
  melted?(now: Now): number;
  /** The hour it always is here, if it isn't the visitor's own. */
  readonly always?: number;
  /** Shows as much of its story as the voice has told. Never called behind an altar. */
  tell?(story: Story): void;
}

/** A touch, as the line of sight it goes along: from the eye through a point of the window. */
export interface Touch {
  eye: Eye;
  x: number;
  y: number;
  kind: "down" | "move" | "up" | "tap";
}

/** Where a line of sight meets a level, such as water. Nothing if it looks up. */
export function onLevel({ eye, x, y }: Touch, level: number): Spot3 | undefined {
  const down = (level - eye.y) / (y - eye.y);
  if (!(down > 0) || down > 400) return undefined;
  return { x: eye.x + (x - eye.x) * down, y: level, z: eye.far * (1 - down) };
}
