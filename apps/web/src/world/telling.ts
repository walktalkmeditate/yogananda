import type { Afloat, DayFlowerName, Ring, SkyYear } from "@yogananda/core";
import type { LampAbove } from "../together/company.ts";
import type { Mood } from "./things.ts";

/** A bell on a stick of incense. */
export interface BellNow {
  /** Which one it is. A thread can also hang there empty. */
  ring?: Ring | undefined;
  /** The stick it hangs on, and how high, in whole sticks. The last one hangs on the cup. */
  stick: number;
  height: number;
  onCup: boolean;
  /** In seconds: how long ago it rang, and how long ago its thread burned through. Less than nothing if that is still to come. */
  swung: number;
  fallen: number;
}

/** The incense in the page's pixels: its foot, how tall a whole stick is, how much of one each has left, 0 to 1, and which of them burns. */
export interface StickNow {
  x: number;
  y: number;
  whole: number;
  heights: number[];
  burning: number;
  burns: boolean;
  /** How brightly it glows. It dims under a finger that ends a sitting. */
  glows: number;
  bells: BellNow[];
  /** How much ash all of somebody's sittings have left in the cup, 0 to 1. */
  ash: number;
}

/** What the voice tells of in a land: how far its wonder has gathered, how near that is, how high the fire burns, and how often someone has called. */
export interface Story {
  wonder: number;
  near: number;
  /** How brightly it shines, which is less while eyes are closed, and behind a face. */
  bright: number;
  fire: number;
  calls: number;
  /** The weather it has, and how far the place has melted into light. */
  clouds: number;
  rain: number;
  melts: number;
}

/** The bell that brings a line each day: whether it hangs at this altar, and how long ago it was touched, in seconds. */
export interface BellHere {
  hangs: boolean;
  rung: number;
}

/** A flower in the page's pixels: the middle of its foot, and how wide it is. */
export interface FlowerAt {
  x: number;
  y: number;
  wide: number;
}

/** The flower of the day, as it has grown by now: which one it is, how far it has opened, and how much of it has fallen. */
export interface Bloom {
  name: DayFlowerName;
  /** Settles how its petals lie. */
  seed: number;
  open: number;
  gone: number;
  /** How much light is in its heart, and whether any of it stays there, to leave with the petals. */
  light: number;
  holds: boolean;
}

/** The same on the altar of five, where it lies, and where it is just now. */
export interface FlowerNow extends Bloom {
  /** Whether it was laid before somebody, on the step where the lamps stand. */
  isLaid: boolean;
  lies: FlowerAt;
  now: FlowerAt;
  /** How far it has been lifted, 0 to 1. */
  lifted: number;
}

/** What the page tells the altar it stands on, on every frame. */
export interface Telling {
  /** How far each lamp has been lit, 0 to 1, in the order of its pictures, and then the lamp the light is offered with. */
  lit: number[];
  offering: number;
  /** Whose words today's are, among the pictures. */
  speaks: number;
  /** Whether the lamps wait for the morning's flame, and how far the room has dimmed around the light that is offered. */
  waits: boolean;
  arati: number;
  /** How far a chant has gone inward, 0 to 1. The world grows dark, and the masters stay in the light of their lamps. */
  inward: number;
  /** How far the carved eye has woken, how far the star has opened, how high the light has risen after the incense, and how far the light has formed in the dark glass. */
  awake: number;
  open: number;
  risen: number;
  glass: number;
  mood(thing: string): Mood;
  incense?: StickNow | undefined;
  /** While somebody sits at a master's own altar: how much of his incense is left, and how brightly it glows. */
  sitting?: { left: number; glows: number } | undefined;
  /** In seconds: how long ago the incense went out. */
  outFor?: number | undefined;
  /** This year of somebody's own sky, if they have sat here before. It is another one whenever something in it changes. */
  sky?: SkyYear | undefined;
  /** Whether the small lamp beside the incense burns, and the lamps of everyone who sits now and has lit theirs. */
  together?: boolean;
  company?: LampAbove[];
  /** Only an app has one. */
  bell?: BellHere | undefined;
  offered: Afloat[];
  flower?: FlowerNow | undefined;
  /** The same flower at the own altar of the master it was brought to. */
  given?: Bloom | undefined;
  /** How far the white flower has opened, which is in one place, in one night. */
  white?: number | undefined;
  /** While the book is heard: how loud the voice is, how far the land is hidden in the dark, and how far its story has come. */
  voice?: number;
  hidden?: number;
  story?: Story;
  /** His photograph: how far it has gone blank under a hand, and where and how far it has been asked for, in the page's pixels. */
  plate?: { blank: number; x: number; y: number; asked: number } | undefined;
  /** The flame in the visitor's hand, in the page's pixels, and how much light it gives. */
  held?: { x: number; y: number; size: number; glow: number } | undefined;
  feast: boolean;
}
