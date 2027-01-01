import { Flame, natureOf } from "@yogananda/core";
import { room } from "../scenes/room.ts";
import { draw } from "./drawing.ts";

const CATCHES_S = 0.7;
/** For a lamp of size 1, in pixels: the canvas it needs for all of its glow, and how far its wick and its foot are above the lower edge. */
export const LAMP = { wide: 80, high: 68, wick: 22, foot: 14 };

const still = matchMedia("(prefers-reduced-motion: reduce)");
const burning = new Set<SmallLamp>();
let drawnAt = 0;

/** One clay lamp on a canvas of its own, which has to be as large as LAMP says. */
export class SmallLamp {
  /** How strongly a voice sounds beside it, 0 to 1. */
  voiced = 0;
  /** How far it has gone down for the night, 0 to 1. */
  low = 0;
  /** Air of its own, such as it feels when it is carried, in window heights a second. */
  draft: [number, number] = [0, 0];
  private readonly flame = new Flame(natureOf(burning.size * 5 + 2));
  private light: number;
  private seen = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly size: number,
    private lit: boolean,
  ) {
    this.light = lit ? 1 : 0;
    new ResizeObserver(() => this.measure()).observe(canvas);
    new IntersectionObserver(([entry]) => {
      this.seen = entry?.isIntersecting ?? false;
      this.draw(0);
    }).observe(canvas);
    burning.add(this);
  }

  /** Lights it, or puts it out. */
  set(lit: boolean): void {
    if (lit && !this.lit) this.flame.flare();
    this.lit = lit;
    if (still.matches) this.light = lit ? 1 : 0;
    this.draw(0);
  }

  /** Its page is gone. */
  discard(): void {
    burning.delete(this);
  }

  private measure(): void {
    const sharp = Math.min(2, devicePixelRatio);
    this.canvas.width = Math.round(this.canvas.clientWidth * sharp);
    this.canvas.height = Math.round(this.canvas.clientHeight * sharp);
    this.draw(0);
  }

  draw(seconds: number): void {
    if (!this.seen || !this.canvas.width) return;
    const [wide, high] = [this.canvas.clientWidth, this.canvas.clientHeight];
    const [x, y] = [wide / 2, high - LAMP.wick * this.size];
    if (seconds) {
      const box = this.canvas.getBoundingClientRect();
      const [across, down] = room.from(box.left, box.top).at(x / room.high, (y - 14 * this.size) / room.high);
      this.flame.step([across + this.draft[0], down + this.draft[1]], seconds);
      this.light = Math.max(0, Math.min(1, this.light + ((this.lit ? 1 : -1) * seconds) / CATCHES_S));
    }
    const { lean, height, glow, wisp } = this.flame;
    const voiced = 1 + 0.35 * this.voiced;
    draw(this.canvas, wide, [{ x, y, size: this.size, light: this.light * (1 - 0.45 * this.low), lean, height: height * voiced * (1 - 0.5 * this.low), glow: glow * voiced, wisp, saved: false }]);
  }
}

const burn = (now: number) => {
  requestAnimationFrame(burn);
  const seconds = Math.min(0.05, (now - drawnAt) / 1000);
  drawnAt = now;
  if (still.matches) return;
  room.breathe(now);
  for (const lamp of burning) lamp.draw(seconds);
};
requestAnimationFrame(burn);
