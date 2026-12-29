import { Circling } from "@yogananda/core";
import { HeldFlame } from "./held.ts";

/** A finger that is only scrolling past doesn't pick the flame up. */
const PICKED_UP_AFTER_MS = 170;
const PICKED_UP_BY_PX = 5;
/** Under a finger, the flame stands clear of it. */
const ABOVE_FINGER = 34;
/** How long to hold the flame in place before letting go sets a lamp without carrying it. */
const HELD_LONG_MS = 650;
const COMES_BACK_MS = 320;

/** A flame that a hand has let go of. */
export interface LetGo {
  x: number;
  y: number;
  /** How many times it was circled first. */
  rounds: number;
  /** It never left its lamp, but was held there a good while. */
  heldInPlace: boolean;
}

export interface Watching {
  take(): void;
  /** A circle has just closed, and how many there have been. */
  round(rounds: number): void;
  /** Whether the flame may stay where it was let go. If not, it goes back to its lamp. */
  letGo(at: LetGo): boolean;
  /** The flame was touched and not picked up. */
  tapped(): void;
}

/** Picks a flame up from a lamp and carries it, by a hand or by itself. There is only one in the air at a time. */
export class Carrying {
  /** Where the flame is now, and which altar it was taken from. */
  flame: HeldFlame | undefined;
  altar = "";
  private circling = new Circling();
  private watching: Watching | undefined;
  private lamp: HTMLElement | undefined;
  private readonly still: () => boolean;

  constructor(still: () => boolean) {
    this.still = still;
  }

  /** Draws a flame once out of sight, so the first one to be picked up doesn't stutter. */
  warm(): void {
    if (this.flame) return;
    const unseen = new HeldFlame(-innerWidth, -innerHeight, 1, true);
    requestAnimationFrame(() => requestAnimationFrame(() => unseen.stop()));
  }

  private wick(lamp: HTMLElement): { x: number; y: number; size: number } {
    const box = lamp.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.bottom - box.height * 0.24, size: box.height * 0.5 };
  }

  private take(altar: string, lamp: HTMLElement, watching: Watching): void {
    const { x, y, size } = this.wick(lamp);
    this.flame?.stop();
    this.flame = new HeldFlame(x, y, size, this.still());
    this.altar = altar;
    this.lamp = lamp;
    this.watching = watching;
    this.circling = new Circling();
    document.documentElement.dataset["carrying"] = "";
    watching.take();
  }

  private move(x: number, y: number): void {
    if (!this.flame) return;
    this.flame.x = x;
    this.flame.y = y;
    if (this.circling.move([x / innerHeight, y / innerHeight])) this.watching?.round(this.circling.rounds);
  }

  private letGo(heldInPlace = false): void {
    const { flame, watching } = this;
    if (!flame || !watching) return;
    if (watching.letGo({ x: flame.x, y: flame.y, rounds: this.circling.rounds, heldInPlace })) this.putOut();
    else this.goBack();
  }

  /** The flame flies back to its lamp. */
  private goBack(): void {
    const { flame, lamp } = this;
    if (!flame || !lamp) return;
    const [fromX, fromY, began] = [flame.x, flame.y, performance.now()];
    delete document.documentElement.dataset["carrying"];
    const step = (now: number) => {
      if (this.flame !== flame) return;
      const passed = Math.min(1, Math.max(0, (now - began) / COMES_BACK_MS));
      const home = this.wick(lamp);
      const eased = passed * passed * (3 - 2 * passed);
      flame.x = fromX + (home.x - fromX) * eased;
      flame.y = fromY + (home.y - fromY) * eased;
      if (passed < 1 && !this.still()) requestAnimationFrame(step);
      else this.putOut();
    };
    requestAnimationFrame(step);
  }

  private putOut(): void {
    this.flame?.stop();
    this.flame = undefined;
    delete document.documentElement.dataset["carrying"];
  }

  /** Lets a hand take the flame from this lamp. */
  from(altar: string, lamp: HTMLElement, watching: Watching): void {
    let pointer: number | undefined;
    let touched = { x: 0, y: 0, at: 0 };
    let waiting = 0;
    let taken = false;
    const lift = (event: PointerEvent) => {
      if (taken) return;
      taken = true;
      this.take(altar, lamp, watching);
      this.follow(event);
    };
    const end = () => {
      clearTimeout(waiting);
      pointer = undefined;
      taken = false;
    };

    lamp.addEventListener("pointerdown", (event) => {
      if (this.flame || event.button !== 0) return;
      pointer = event.pointerId;
      touched = { x: event.clientX, y: event.clientY, at: performance.now() };
      lamp.setPointerCapture(event.pointerId);
      waiting = window.setTimeout(() => lift(event), PICKED_UP_AFTER_MS);
    });
    lamp.addEventListener("pointermove", (event) => {
      if (event.pointerId !== pointer) return;
      const far = Math.hypot(event.clientX - touched.x, event.clientY - touched.y);
      if (!taken && event.pointerType !== "touch" && far > PICKED_UP_BY_PX) lift(event);
      if (taken) this.follow(event);
    });
    lamp.addEventListener("pointerup", (event) => {
      if (event.pointerId !== pointer) return;
      const inPlace = Math.hypot(event.clientX - touched.x, event.clientY - touched.y) < PICKED_UP_BY_PX * 2;
      if (taken) this.letGo(inPlace && performance.now() - touched.at > HELD_LONG_MS);
      else watching.tapped();
      end();
    });
    lamp.addEventListener("pointercancel", () => {
      if (taken) this.goBack();
      end();
    });
    /* Once the flame is in the hand, the page stays where it is. */
    lamp.addEventListener("touchmove", (event) => taken && event.cancelable && event.preventDefault(), { passive: false });
    lamp.addEventListener("contextmenu", (event) => event.preventDefault());
    addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || !taken) return;
      this.goBack();
      end();
    });
  }

  private follow({ clientX, clientY, pointerType }: PointerEvent): void {
    this.move(clientX, clientY - (pointerType === "touch" ? ABOVE_FINGER : 0));
  }

  /** Carries the flame by itself along a path, and lets it go at the end. `path` runs from 0 to 1. */
  perform(altar: string, lamp: HTMLElement, watching: Watching, seconds: number, path: (along: number) => { x: number; y: number }): void {
    if (this.flame) return;
    this.take(altar, lamp, watching);
    const { flame } = this;
    const began = performance.now();
    const step = (now: number) => {
      if (this.flame !== flame) return;
      const along = Math.min(1, Math.max(0, (now - began) / 1000 / seconds));
      const { x, y } = path(along);
      this.move(x, y);
      if (along < 1) requestAnimationFrame(step);
      else this.letGo();
    };
    requestAnimationFrame(step);
  }
}
