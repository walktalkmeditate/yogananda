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
const COMES_TO_STAND_MS = 1100;

/** A flame that a hand has let go of. */
export interface LetGo {
  x: number;
  y: number;
  /** How far that is from the lamp it was taken from, in pixels. */
  away: number;
  /** How many times it was circled first. */
  rounds: number;
  /** It never left its lamp, but was held there a good while. */
  heldInPlace: boolean;
}

/** Somewhere the flame goes to stand for a while, before it is put down for good. */
export interface Stay {
  at(): { x: number; y: number; size: number };
  /** Called on every frame once it stands there. True when it is over. */
  step(flame: HeldFlame, seconds: number): boolean;
  done(): void;
}

export interface Watching {
  /** Whether there is a flame here to take. */
  isLit(): boolean;
  take(): void;
  /** A circle has just closed, and how many there have been. */
  round(rounds: number): void;
  /** Whether the flame may stay where it was let go. If not, it goes back to its lamp, or to stand somewhere first. */
  letGo(at: LetGo): boolean | Stay;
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
  private standing: Stay | undefined;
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
    if (this.circling.close()) watching.round(this.circling.rounds);
    const home = this.wick(this.lamp!);
    const away = Math.hypot(flame.x - home.x, flame.y - home.y);
    const stays = watching.letGo({ x: flame.x, y: flame.y, away, rounds: this.circling.rounds, heldInPlace });
    if (typeof stays === "object") this.stand(stays);
    else if (stays) this.putOut();
    else this.goBack();
  }

  /** The flame goes where it is wanted, and stands there until that is over. */
  private stand(stay: Stay): void {
    const { flame } = this;
    if (!flame) return;
    this.standing = stay;
    const [from, began] = [{ x: flame.x, y: flame.y, size: flame.size }, performance.now()];
    let before = began;
    delete document.documentElement.dataset["carrying"];
    const step = (now: number) => {
      if (this.flame !== flame) return;
      const passed = this.still() ? 1 : Math.min(1, Math.max(0, (now - began) / COMES_TO_STAND_MS));
      const eased = passed * passed * (3 - 2 * passed);
      const to = stay.at();
      flame.x = from.x + (to.x - from.x) * eased;
      flame.y = from.y + (to.y - from.y) * eased;
      flame.size = from.size + (to.size - from.size) * eased;
      const over = passed === 1 && stay.step(flame, Math.min(0.1, (now - before) / 1000));
      before = now;
      if (!over) return void requestAnimationFrame(step);
      this.drop();
    };
    requestAnimationFrame(step);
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

  /** Puts the flame out wherever it is, because the visitor goes elsewhere or its time is over. */
  drop(): void {
    const { standing } = this;
    this.standing = undefined;
    this.putOut();
    standing?.done();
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
    let furthest = 0;
    let waiting = 0;
    let taken = false;
    const lift = (event: PointerEvent) => {
      if (taken) return;
      taken = true;
      this.take(altar, lamp, watching);
      document.documentElement.dataset["carrying"] = "";
      this.follow(event);
    };
    const end = () => {
      clearTimeout(waiting);
      pointer = undefined;
      taken = false;
    };

    lamp.addEventListener("pointerdown", (event) => {
      if (this.flame || pointer !== undefined || event.button !== 0 || !watching.isLit()) return;
      pointer = event.pointerId;
      touched = { x: event.clientX, y: event.clientY, at: performance.now() };
      furthest = 0;
      lamp.setPointerCapture(event.pointerId);
      waiting = window.setTimeout(() => lift(event), PICKED_UP_AFTER_MS);
    });
    lamp.addEventListener("pointermove", (event) => {
      if (event.pointerId !== pointer) return;
      furthest = Math.max(furthest, Math.hypot(event.clientX - touched.x, event.clientY - touched.y));
      if (!taken && event.pointerType !== "touch" && furthest > PICKED_UP_BY_PX) lift(event);
      if (taken) this.follow(event);
    });
    lamp.addEventListener("pointerup", (event) => {
      if (event.pointerId !== pointer) return;
      if (taken) this.letGo(furthest < PICKED_UP_BY_PX * 2 && performance.now() - touched.at > HELD_LONG_MS);
      else watching.tapped();
      end();
    });
    lamp.addEventListener("pointercancel", (event) => {
      if (event.pointerId !== pointer) return;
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

  /**
   * Carries the flame by itself along a path, and lets it go at the end. `path` runs from 0 to 1, and gives nothing
   * once its altar is out of sight.
   */
  perform(altar: string, lamp: HTMLElement, watching: Watching, seconds: number, path: (along: number) => { x: number; y: number } | undefined): void {
    if (this.flame) return;
    this.take(altar, lamp, watching);
    const { flame } = this;
    const began = performance.now();
    let stopped = false;
    const stop = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      stopped = true;
      this.goBack();
    };
    addEventListener("keydown", stop);
    const step = (now: number) => {
      if (this.flame !== flame || stopped) return removeEventListener("keydown", stop);
      const along = Math.min(1, Math.max(0, (now - began) / 1000 / seconds));
      const at = path(along);
      if (at) this.move(at.x, at.y);
      if (at && along < 1) return void requestAnimationFrame(step);
      removeEventListener("keydown", stop);
      if (at) this.letGo();
      else this.putOut();
    };
    requestAnimationFrame(step);
  }
}
