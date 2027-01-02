import { altarDay, Coloring } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { keepDetail } from "../scenes/detail.ts";
import { room } from "../scenes/room.ts";
import { air } from "./air.ts";
import type { Window } from "./layout.ts";
import { type Leaving, Picture } from "./picture.ts";
import type { Moment, PlaceWorld } from "./place-world.ts";
import type { Telling } from "./telling.ts";
import type { Drift } from "./window-camera.ts";

/** The most of the screen's own points that are drawn for each of the page's, and the most in all. */
const [FINEST, MOST_POINTS] = [2, 3_500_000];
/** What a device that couldn't keep up with the finest picture today could keep up with. */
interface Plain {
  day: string;
  detail: number;
}
const PLAIN = "draws-plainly";
/** The hour's own time begins here, so that smoke and clouds are already under way. */
const OPENING_TIME = 40;

/** How long the place in front is left alone between two things that are made ready behind it. */
const RESTS_MS = 110;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** The view on its way: how the place in front lies while it comes, and how the one that was left does. */
export interface Crossing extends Leaving {
  comes: Drift;
}

export interface Given {
  still(): boolean;
  moment(): Moment;
  telling(place: string): Telling;
  /** How far color has come, if someone asked to see it that way. */
  color(): number | undefined;
}

/** Draws the place in front, and while the visitor goes from one to another, both. */
export class Stage {
  here = "";
  crossing: Crossing | undefined;
  /** How the view lies when it has come near something on the altar. */
  near: Drift | undefined;
  private readonly worlds = new Map<string, PlaceWorld>();
  private readonly picture: Picture;
  private readonly coloring = new Coloring();
  private next = keepDetail();
  private detail = 1;
  /** Whether edges are smoothed the quick way. Changing back and forth would hold the device up each time, so that is settled for the day. */
  private isPlain = false;
  private size: Window = { wide: 0, high: 0 };
  private drawnRatio = 0;
  private measured = new Set<string>();
  private began = performance.now();
  /** A place that the visitor is waiting for. */
  private wanted: string | undefined;
  /** How many places are being made ready just now. Frames are late for that, and drawing less finely wouldn't help. */
  private preparing = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private readonly given: Given,
  ) {
    this.picture = new Picture(canvas);
    const before = recall<Plain | undefined>(PLAIN, undefined);
    if (before?.day !== altarDay(new Date())) return;
    this.detail = before.detail;
    this.next = keepDetail(before.detail);
    this.drawPlainly();
  }

  private drawPlainly(): void {
    this.isPlain = true;
    this.picture.smoothAfterward();
  }

  /** Draws as finely as this device can keep up with. */
  private keepUp(took: number): void {
    const detail = this.next(took, this.preparing > 0);
    if (detail === this.detail) return;
    this.detail = detail;
    if (!this.isPlain) this.drawPlainly();
    keep(PLAIN, { day: altarDay(new Date()), detail } satisfies Plain);
  }

  /** Puts up a place, and gets the graphics card ready for it. The first one is shown as soon as it can be, and `warm` sees to the rest of it. */
  async add(id: string, making: Promise<PlaceWorld>): Promise<void> {
    this.preparing += 1;
    try {
      const world = await making;
      await world.stand.ready();
      const isFirst = !this.worlds.size;
      this.worlds.get(id)?.discard();
      this.worlds.set(id, world);
      this.measured.delete(id);
      this.fitWindow();
      this.measure(id);
      world.step(this.given.telling(id), this.given.moment(), 0);
      await (isFirst ? this.picture.build(world.seen()) : this.warm(id));
    } finally {
      this.preparing -= 1;
    }
  }

  /** Makes ready whatever in a place hasn't been seen yet, a little at a time unless the visitor is waiting for it. */
  async warm(id: string): Promise<void> {
    const world = this.worlds.get(id);
    this.preparing += 1;
    try {
      await this.picture.warm(world!.seen(), async () => {
        if (this.wanted === id) return;
        await new Promise(requestAnimationFrame);
        this.preparing -= 1;
        await pause(RESTS_MS);
        await this.untilQuiet(id);
        this.preparing += 1;
      });
    } finally {
      this.preparing -= 1;
    }
  }

  /** The visitor waits for this place, so it comes before all others until it is `ready`. */
  async hurry(id: string, ready: Promise<void>): Promise<void> {
    this.wanted = id;
    try {
      await ready;
    } finally {
      this.wanted = undefined;
    }
  }

  /** Waits while the view moves, or while another place than this one is wanted. */
  async untilQuiet(id: string): Promise<void> {
    while (this.crossing || (this.wanted !== undefined && this.wanted !== id)) await pause(RESTS_MS);
  }

  /** Keeps the place in front as it was last drawn, for another to come over it. */
  leave(): void {
    this.picture.hold();
  }

  /** The view has come to rest. */
  settle(): void {
    this.crossing = undefined;
    this.picture.release();
  }

  /** How far color has come. */
  get color(): number {
    return air.uColor.value;
  }

  has(id: string): boolean {
    return this.worlds.has(id);
  }

  /** Takes a place down that isn't needed any more. */
  remove(id: string): void {
    this.worlds.get(id)?.discard();
    this.worlds.delete(id);
    this.measured.delete(id);
  }

  /** The places that are up. */
  get places(): string[] {
    return [...this.worlds.keys()];
  }

  world(id: string): PlaceWorld | undefined {
    return this.worlds.get(id);
  }

  private fitWindow(): void {
    const [wide, high] = [this.canvas.clientWidth, this.canvas.clientHeight];
    const ratio = Math.min(devicePixelRatio, FINEST, Math.max(1, Math.sqrt(MOST_POINTS / (wide * high)))) * this.detail;
    if (wide === this.size.wide && high === this.size.high && ratio === this.drawnRatio) return;
    if (wide !== this.size.wide || high !== this.size.high) this.measured.clear();
    this.size = { wide, high };
    this.drawnRatio = ratio;
    this.picture.resize(wide, high, ratio);
  }

  /** The page has moved something, so everything is measured again before it is next drawn. */
  remeasure(): void {
    this.measured.clear();
  }

  private measure(id: string): void {
    if (this.measured.has(id) || !this.size.wide) return;
    this.measured.add(id);
    this.worlds.get(id)?.setOut(this.size);
  }

  /** Draws the next picture, if it is time for one. */
  step(now: number, last: number): boolean {
    const still = this.given.still();
    if (!still && !room.isDue(now, last)) return false;
    const passed = still ? 0 : Math.min(0.05, (now - last) / 1000);
    if (!room.rest && !still && !this.crossing) this.keepUp(now - last);
    this.fitWindow();
    air.uTime.value = OPENING_TIME + (still ? 0 : (now - this.began) / 1000);
    const moment = this.given.moment();
    this.coloring.step(passed);
    air.uColor.value = this.given.color() ?? (still ? 1 : this.coloring.here);
    air.uCalm.value = still ? 1 : room.calm;
    room.breathe(now);
    this.draw(moment, passed);
    return true;
  }

  /** Draws the place in front as it is on any day, for `take` to have a look at it, and then as it is again. */
  drawForAnyDay(take: () => void): void {
    const todays = this.worlds.get(this.here)?.stand.todays;
    const draw = (): void => this.draw(this.given.moment(), 0);
    if (!todays?.visible) {
      draw();
      return take();
    }
    todays.visible = false;
    draw();
    take();
    todays.visible = true;
    draw();
  }

  private draw(moment: Moment, passed: number): void {
    const { here, crossing } = this;
    const world = this.worlds.get(here);
    if (!world) return;
    this.measure(here);
    const telling = this.given.telling(here);
    world.step(telling, moment, passed);
    const { uDim, uBlooms, uMelt } = this.picture.last.uniforms as { uDim: { value: number }; uBlooms: { value: number }; uMelt: { value: number } };
    uDim.value = 1 + 0.75 * telling.risen;
    uBlooms.value = 0.24 + 0.3 * telling.risen;
    uMelt.value = crossing ? 0 : world.melted;
    this.picture.draw(world.seen(crossing?.comes ?? this.near), crossing);
    if (!this.picture.isGone) this.canvas.dataset["drawn"] = "";
  }

  /** Whether the browser has taken the graphics card, and not given it back yet. */
  get isGone(): boolean {
    return this.picture.isGone;
  }

  /** Goes on without the graphics card that was taken: puts a new canvas in place of the one there is, and gives it back. */
  renew(): HTMLCanvasElement {
    const fresh = this.canvas.cloneNode() as HTMLCanvasElement;
    delete fresh.dataset["drawn"];
    this.canvas.replaceWith(fresh);
    this.canvas = fresh;
    this.picture.renew(fresh);
    this.restart();
    return fresh;
  }

  /** The browser took the graphics card back and has given it again. */
  restart(): void {
    this.next = keepDetail(this.detail);
    this.measured.clear();
    this.began = performance.now();
  }
}
