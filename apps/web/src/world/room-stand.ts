import type { Point } from "@yogananda/core";
import { Group } from "three";
import { uprightBox } from "../altar/sideways.ts";
import { air } from "./air.ts";
import type { Burning } from "./fire.ts";
import { Flames, type Wick } from "./flames.ts";
import { middle, paneOf, tall, type Window } from "./layout.ts";
import { formingEye, show } from "./lights-over.ts";
import { PETALS } from "./loose.ts";
import type { Stand, Stepped } from "./stand.ts";
import type { Telling } from "./telling.ts";
import { Rain } from "./rain.ts";
import { VESSELS } from "./vessels.ts";
import { type Eye, seenFrom } from "./window-camera.ts";

/** The lamp is a little before the window, so that its light falls on nothing behind it too hard. */
const BEFORE = 0.12;
/** The inner light: how high over the middle of the window, and how wide its ring is, in window heights or, on a narrow one, in its widths. */
const LIGHT = { high: 0.17, ring: 0.125, narrow: 0.25 };

/** What stands before a land while the book is heard: one small clay lamp, and nothing else. Its flame is the voice's. */
export class RoomStand implements Stand {
  readonly group = new Group();
  readonly hosts = false;
  readonly bare = true;
  readonly petal = PETALS["marigold"]!;
  private readonly lamp = VESSELS.cup().group;
  private readonly flames = new Flames(5);
  private readonly light = formingEye();
  private readonly rain = new Rain();
  private wick: Omit<Wick, "lit"> | undefined;
  private wide = 1;
  private eye: Eye = { x: 0, y: 0, far: 1.5 };
  shed?: (at: Point, pace: Point) => void;
  spit?: (at: Point) => void;

  constructor(private readonly section: HTMLElement) {
    this.flames.spat = (at) => this.spit?.(at);
    this.light.renderOrder = 7;
    this.group.add(this.lamp, this.light, this.rain.mesh);
  }

  ready = async (): Promise<void> => undefined;

  setOut(window: Window, eye: Eye): void {
    this.eye = eye;
    this.wide = window.wide / window.high;
    this.rain.setOut(this.wide);
    const box = this.section.querySelector(".lamp")!.getBoundingClientRect();
    if (!box.width) return;
    const pane = paneOf(this.section.closest("[data-sideways]") ? uprightBox(box, window.high) : box, window);
    const nearer = (eye.far - BEFORE) / eye.far;
    const size = tall(pane) * nearer;
    const at = { x: eye.x + (middle(pane) - eye.x) * nearer, y: eye.y + (pane.bottom + tall(pane) * 0.33 - eye.y) * nearer, z: BEFORE };
    this.wick = { ...at, size, reach: 0.5, power: 0.55 };
    this.lamp.position.set(at.x, at.y, at.z);
    this.lamp.scale.setScalar(size);
    this.light.position.set(0, LIGHT.high, 0.02);
    this.light.scale.setScalar(Math.min(LIGHT.ring, LIGHT.narrow * this.wide));
  }

  step(telling: Telling, passed: number): Stepped {
    show(this.light, telling.glass);
    this.rain.fall((telling.story?.rain ?? 0) * (1 - telling.inward));
    const burning: Burning[] = this.wick ? this.flames.burn([{ ...this.wick, lit: telling.lit[0] ?? 1 }], [seenFrom(this.wick, this.eye)], this.wide, passed) : [];
    /* The voice lifts the flame, as it does the small one in the margin of the page. */
    for (const one of burning) {
      const lifts = 0.8 + 0.5 * telling.voice!;
      one.height *= lifts;
      one.glow! *= lifts;
    }
    return { burning, tip: undefined, floor: 2 - air.uCalm.value };
  }

  flame() {
    return this.flames.flame(0);
  }

  flare(): void {
    this.flames.flare();
  }

  discard(): void {}
}
