import { Coloring } from "@yogananda/core";
import { keepDetail } from "../scenes/detail.ts";
import { room } from "../scenes/room.ts";
import { air } from "./air.ts";
import type { Window } from "./layout.ts";
import { type Coming, Picture } from "./picture.ts";
import type { Moment, PlaceWorld } from "./place-world.ts";
import type { Telling } from "./telling.ts";
import type { Drift } from "./window-camera.ts";

/** The most of the screen's own points that are drawn for each of the page's. */
const FINEST = 2;
/** The hour's own time begins here, so that smoke and clouds are already under way. */
const OPENING_TIME = 40;

/** The view on its way from the place in front to another. */
export interface Crossing {
  to: string;
  first: Drift;
  second: Drift;
  /** How far the second has come over the first, 0 to 1, from which side, and around what. */
  over: number;
  from: Coming["from"];
  middle: { x: number; y: number };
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
  private readonly worlds = new Map<string, PlaceWorld>();
  private readonly picture: Picture;
  private readonly coloring = new Coloring();
  private next = keepDetail();
  private detail = 1;
  private size: Window = { wide: 0, high: 0 };
  private drawnRatio = 0;
  private measured = new Set<string>();
  private began = performance.now();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly given: Given,
  ) {
    this.picture = new Picture(canvas);
  }

  /** Puts up a place, and gets the graphics card ready for it. */
  async add(id: string, world: PlaceWorld): Promise<void> {
    this.worlds.set(id, world);
    this.fitWindow();
    this.measure(id);
    await this.picture.warm(world.scene);
  }

  /** How far color has come. */
  get color(): number {
    return air.uColor.value;
  }

  has(id: string): boolean {
    return this.worlds.has(id);
  }

  world(id: string): PlaceWorld | undefined {
    return this.worlds.get(id);
  }

  private fitWindow(): void {
    const [wide, high] = [this.canvas.clientWidth, this.canvas.clientHeight];
    const ratio = Math.min(devicePixelRatio, FINEST) * this.detail;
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
    if (!room.rest && !still && !this.crossing) this.detail = this.next(now - last);
    this.fitWindow();
    air.uTime.value = OPENING_TIME + (still ? 0 : (now - this.began) / 1000);
    const moment = this.given.moment();
    this.coloring.step(moment.still, passed);
    air.uColor.value = this.given.color() ?? (still ? 1 : this.coloring.here);
    air.uCalm.value = still ? 1 : room.calm;
    room.breathe(now);
    this.draw(moment, passed);
    return true;
  }

  private draw(moment: Moment, passed: number): void {
    const { here, crossing } = this;
    const first = this.worlds.get(here);
    if (!first) return;
    this.measure(here);
    const telling = this.given.telling(here);
    first.step(telling, moment, passed);
    this.picture.last.uniforms["uDim"]!.value = 1 + 0.75 * telling.risen;
    this.picture.last.uniforms["uBlooms"]!.value = 0.24 + 0.3 * telling.risen;
    this.picture.last.uniforms["uMelt"]!.value = crossing ? 0 : first.melted;
    const second = crossing && this.worlds.get(crossing.to);
    if (!crossing || !second) this.picture.draw(first.seen(crossing?.first));
    else {
      this.measure(crossing.to);
      second.step(this.given.telling(crossing.to), moment, passed);
      if (crossing.over <= 0) this.picture.draw(first.seen(crossing.first));
      else if (crossing.over >= 1) this.picture.draw(second.seen(crossing.second));
      else this.picture.draw(first.seen(crossing.first), { seen: second.seen(crossing.second), along: crossing.over, from: crossing.from, middle: crossing.middle });
    }
    this.canvas.dataset["drawn"] = "";
  }

  /** The browser took the graphics card back and has given it again. */
  restart(): void {
    this.next = keepDetail();
    this.measured.clear();
    this.began = performance.now();
  }
}
