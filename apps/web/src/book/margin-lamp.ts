import { LAMP, SmallLamp } from "../lamps/small.ts";
import { room } from "../scenes/room.ts";
import type { Leaf } from "./leaf.ts";

/** How quickly it glides to another sentence, and how far, in window heights, before it is simply there. */
const [GLIDE, FAR] = [5, 1.2];
const still = matchMedia("(prefers-reduced-motion: reduce)");

/** The lamp that stands in the margin, by the sentence that is read. */
export class MarginLamp {
  private readonly flame: HTMLCanvasElement;
  private readonly light: HTMLElement;
  private readonly size: number;
  private readonly lamp: SmallLamp;
  private readonly watcher: ResizeObserver;
  private stands = 0;
  private goesTo = 0;

  constructor(
    private readonly leaf: Leaf,
    private at: HTMLElement,
  ) {
    this.flame = leaf.text.querySelector("[data-flame]")!;
    this.light = leaf.text.querySelector("[data-light-around]")!;
    this.size = this.margin > 48 ? 1.2 : 0.9;
    this.flame.style.width = `${LAMP.wide * this.size}px`;
    this.flame.style.height = `${LAMP.high * this.size}px`;
    this.lamp = new SmallLamp(this.flame, this.size, true);
    this.watcher = new ResizeObserver(() => {
      this.stands = this.footOf(this.at);
      this.moveTo(this.at);
    });
    this.watcher.observe(leaf.text);
  }

  private get margin(): number {
    return parseFloat(getComputedStyle(this.leaf.main).paddingLeft);
  }

  private footOf(sentence: HTMLElement): number {
    const words = document.createRange();
    words.selectNodeContents(sentence);
    const line = words.getClientRects()[0]!;
    return line.top + line.height * 0.8 - this.leaf.text.getBoundingClientRect().top;
  }

  private put(): void {
    const across = -Math.min(34, this.margin / 2);
    this.flame.style.transform = `translate(${across - (LAMP.wide * this.size) / 2}px, ${this.stands - (LAMP.high - LAMP.foot) * this.size}px)`;
    this.light.style.transform = `translate(${across}px, ${this.stands - 14}px) translate(-50%, -50%)`;
  }

  moveTo(sentence: HTMLElement): void {
    this.at = sentence;
    this.goesTo = this.footOf(sentence);
    if (still.matches || Math.abs(this.goesTo - this.stands) > innerHeight * FAR) {
      this.stands = this.goesTo;
      this.lamp.set(true);
    }
    this.put();
  }

  /** Burns on for so many seconds, beside a voice that is so loud, and as far down as the night is near. */
  burn(seconds: number, voiced: number, low: number): void {
    this.lamp.voiced = voiced;
    this.lamp.low = low;
    if (still.matches) return;
    const before = this.stands;
    this.stands += (this.goesTo - this.stands) * (1 - Math.exp(-seconds * GLIDE));
    if (Math.abs(this.goesTo - this.stands) < 0.3) this.stands = this.goesTo;
    if (seconds) this.lamp.draft = [0, (before - this.stands) / seconds / room.high];
    if (this.stands !== before) this.put();
    this.light.style.opacity = String((0.8 + 0.2 * voiced) * (1 - 0.6 * low));
  }

  discard(): void {
    this.watcher.disconnect();
    this.lamp.discard();
  }
}
