import { Shy } from "@yogananda/core";
import { find, less, smooth } from "./clock.ts";

/** In seconds: how long after the last touch the altar falls quiet, how slowly the world around it goes dark, and how soon it is back. */
const QUIET = { waits: 6, comes: 20, goes: 2.2 };
/** How dark the land becomes around somebody who sits. The masters stay in the light of their lamps. */
const DARK = 0.86;
/** In seconds: how long a finger has to rest until the sitting is over, and how long before that begins to show. */
const [ENDS_S, SHOWS_S] = [2.3, 0.22];
const RING = 2 * Math.PI * 30;

interface Page {
  /** Whether somebody sits here, with nothing open that they read or listen to. */
  sits(): boolean;
  end(): void;
  changed(): void;
}

/** The altar around somebody who sits: quiet, and dark but for its flames. A touch brings everything back, and one that stays ends the sitting. */
export class Quiet {
  /** How far a finger has put the ember out, 0 to 1. */
  dims = 0;
  private readonly root = document.documentElement;
  private readonly over = find<HTMLElement>(document, "[data-sits]");
  private readonly ring = find<HTMLElement>(document, "[data-ring]");
  private readonly circle = this.ring.querySelector<SVGCircleElement>("circle:last-of-type")!;
  private readonly dark = new Shy(QUIET);
  private quietFor = 0;
  private finger: { id: number; held: number } | undefined;

  constructor(private readonly page: Page) {
    this.circle.style.strokeDasharray = String(RING);
    this.over.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary) return;
      this.over.setPointerCapture(event.pointerId);
      this.finger = { id: event.pointerId, held: 0 };
      this.ring.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
    });
    for (const over of ["pointerup", "pointercancel"] as const)
      this.over.addEventListener(over, (event) => {
        if (this.finger?.id !== event.pointerId) return;
        this.finger = undefined;
        this.wake();
      });
    this.over.addEventListener("contextmenu", (event) => event.preventDefault());
    this.over.addEventListener("touchmove", (event) => event.cancelable && event.preventDefault(), { passive: false });
    addEventListener("pointermove", (event) => event.pointerType === "mouse" && !this.finger && this.wake());
    for (const kind of ["pointerdown", "keydown"]) addEventListener(kind, (event) => event.target !== this.over && this.wake());
  }

  private wake(): void {
    this.quietFor = 0;
  }

  /** How far the world has gone dark around them. */
  get inward(): number {
    return less.matches ? 0 : DARK * smooth(this.dark.here);
  }

  step(seconds: number): void {
    const sits = this.page.sits();
    this.quietFor = sits ? this.quietFor + seconds : 0;
    this.dark.step(this.finger && sits ? Infinity : this.quietFor, seconds);
    const isQuiet = sits && (this.quietFor > QUIET.waits || this.finger !== undefined);
    if (isQuiet !== "quiet" in this.root.dataset) {
      if (isQuiet) this.root.dataset["quiet"] = "";
      else delete this.root.dataset["quiet"];
      this.over.hidden = !isQuiet;
    }
    this.hold(seconds, sits);
  }

  private hold(seconds: number, sits: boolean): void {
    const { finger } = this;
    if (finger) finger.held += seconds;
    const to = finger && sits ? Math.min(1, Math.max(0, finger.held - SHOWS_S) / (ENDS_S - SHOWS_S)) : 0;
    const before = this.dims;
    this.dims = finger ? to : Math.max(0, this.dims - seconds * 2.5);
    if (this.dims === before && !this.dims) return;
    this.ring.toggleAttribute("data-shown", finger !== undefined && finger.held > SHOWS_S);
    this.circle.style.strokeDashoffset = (RING * (1 - this.dims)).toFixed(2);
    if (this.dims < 1 || !finger) return;
    this.finger = undefined;
    this.dims = 0;
    this.ring.removeAttribute("data-shown");
    navigator.vibrate?.(18);
    this.page.end();
  }
}
