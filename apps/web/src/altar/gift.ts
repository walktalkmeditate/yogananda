import { rename } from "../icons/names.ts";
import type { FlowerAt } from "../world/telling.ts";

const MOVED_PX = 6;
/** A hand that rests on it this long has something to say to it. */
const RESTS_MS = 560;
/** How far outside a picture a flower may be let go and still be laid before it, as a share of its width. */
const NEAR = 0.3;
/** How wide it is before a picture, as a share of the picture. */
const LAID = 0.52;
/** In a hand it is a little nearer, and so a little larger. */
const NEARER = 0.14;
/** How long it takes to be lifted, and to come down: before somebody, or back to where it lay. */
const LIFTS_MS = 190;
const [COMES_DOWN_MS, GOES_BACK_MS] = [620, 480];

interface Given {
  /** Who it lies before, if it has been brought. */
  before(): string | undefined;
  bring(before: string): void;
  /** What the button says it does now. */
  name(): string;
  /** Who a visitor who can't drag it would bring it to first. */
  first(): string;
  /** Whether it may be seen on its way. */
  moves(): boolean;
  /** A hand has rested on it. */
  rested(): void;
  /** It was touched, or has come down somewhere. */
  touched(): void;
}

/** Where the flower lies, where it is just now, and how far it has been lifted, 0 to 1. */
export interface Carried {
  isLaid: boolean;
  lies: FlowerAt;
  now: FlowerAt;
  lifted: number;
  /** How long a hand has rested on it, 0 to 1, until it has something to say. */
  rests: number;
}

const towards = (from: number, to: number, along: number): number => from + (to - from) * along;

/** The one flower of the day, as a hand finds it on the page. It waits on the ledge until it is laid before one of the five, by hand or by a press. The altar draws it. */
export class DayFlower {
  private readonly icons: HTMLElement[];
  private lies: FlowerAt | undefined;
  /** Where it was let go, and when. */
  private dropped: { from: FlowerAt; at: number; takes: number } | undefined;
  /** How far from its slot on the ledge it lies, in pixels. */
  private at = { x: 0, y: 0 };
  private held: { id: number; x: number; y: number; far: number; since: number; by: { x: number; y: number }; began: number; rests: number } | undefined;

  constructor(
    private readonly button: HTMLButtonElement,
    section: HTMLElement,
    private readonly given: Given,
  ) {
    this.icons = [...section.querySelectorAll<HTMLElement>("[data-icon]")];
    new ResizeObserver(() => this.settle()).observe(section);
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || this.held) return;
      button.removeAttribute("data-dropped");
      this.held = { id: event.pointerId, x: event.clientX, y: event.clientY, far: 0, since: 0, by: { x: 0, y: 0 }, began: performance.now(), rests: window.setTimeout(() => this.rested(), RESTS_MS) };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", (event) => this.held?.id === event.pointerId && this.carry(event));
    button.addEventListener("pointerup", (event) => this.held?.id === event.pointerId && this.letGo(event));
    button.addEventListener("pointercancel", () => this.putBack());
    button.addEventListener("contextmenu", (event) => event.preventDefault());
    /* A press that moved nothing, and the same from a keyboard. */
    button.addEventListener("click", (event) => {
      if (event.detail === 0 || !button.hasAttribute("data-dropped")) this.pass();
      button.removeAttribute("data-dropped");
    });
  }

  private rested(): void {
    this.putBack();
    this.button.dataset["dropped"] = "";
    this.given.rested();
  }

  private carry({ clientX, clientY }: PointerEvent): void {
    const { held } = this;
    if (!held) return;
    held.far = Math.max(held.far, Math.hypot(clientX - held.x, clientY - held.y));
    if (held.far < MOVED_PX) return;
    clearTimeout(held.rests);
    held.since ||= performance.now();
    held.by = { x: clientX - held.x, y: clientY - held.y };
    this.button.dataset["held"] = "";
    this.moveTo(held.by.x, held.by.y);
  }

  /** This far from where it lies. Moved apart from its size, so it stays under the finger at any. */
  private moveTo(x: number, y: number): void {
    this.button.style.translate = `${this.at.x + x}px ${this.at.y + y}px`;
  }

  private letGo({ clientX, clientY }: PointerEvent): void {
    const moved = (this.held?.far ?? 0) >= MOVED_PX;
    const from = this.now()?.now;
    this.putBack();
    if (!moved || !from) return;
    this.button.dataset["dropped"] = "";
    const under = this.icons.find((icon) => {
      const { left, right, top, bottom, width } = icon.getBoundingClientRect();
      return clientX > left - width * NEAR && clientX < right + width * NEAR && clientY > top - width * NEAR && clientY < bottom + width * NEAR;
    });
    if (under) this.given.bring(under.dataset["icon"]!);
    this.settle();
    this.dropped = { from, at: performance.now(), takes: under ? COMES_DOWN_MS : GOES_BACK_MS };
    this.given.touched();
  }

  private putBack(): void {
    clearTimeout(this.held?.rests);
    this.held = undefined;
    delete this.button.dataset["held"];
    this.moveTo(0, 0);
  }

  /** Brings it to the first of them, or on to the next. */
  private pass(): void {
    const before = this.given.before();
    const at = this.icons.findIndex((icon) => icon.dataset["icon"] === before);
    const from = this.now()?.now;
    this.given.bring(before ? this.icons[(at + 1) % this.icons.length]!.dataset["icon"]! : this.given.first());
    this.settle();
    if (from) this.dropped = { from, at: performance.now(), takes: COMES_DOWN_MS };
    this.given.touched();
  }

  /** Puts it where it belongs just now: before someone, or waiting on the ledge. */
  settle(): void {
    rename(this.button, this.given.name());
    const { style } = this.button;
    style.translate = style.scale = "";
    this.at = { x: 0, y: 0 };
    const slot = this.button.getBoundingClientRect();
    if (!slot.width) return;
    this.lies = { x: slot.left + slot.width / 2, y: slot.bottom, wide: slot.width };
    const before = this.icons.find((icon) => icon.dataset["icon"] === this.given.before());
    if (before) {
      const [picture, lamp] = [".picture", ".lamp"].map((part) => before.querySelector(part)!.getBoundingClientRect()) as [DOMRect, DOMRect];
      const wide = picture.width * LAID;
      this.at = { x: picture.left + picture.width * 0.2 - slot.left - slot.width / 2, y: lamp.bottom - slot.bottom };
      this.moveTo(0, 0);
      style.scale = String(wide / slot.width);
      this.lies = { x: picture.left + picture.width * 0.2, y: lamp.bottom, wide };
    }
    this.button.toggleAttribute("data-laid", before !== undefined);
  }

  /** Where it is, once it is known where it lies. */
  now(): Carried | undefined {
    const { lies, held, dropped } = this;
    if (!lies) return undefined;
    const isLaid = this.button.hasAttribute("data-laid");
    if (held?.since) {
      const lifted = Math.min(1, (performance.now() - held.since) / LIFTS_MS);
      return { isLaid, lies, now: { x: lies.x + held.by.x, y: lies.y + held.by.y, wide: lies.wide * (1 + NEARER * lifted) }, lifted, rests: 0 };
    }
    const rests = held ? Math.min(1, (performance.now() - held.began) / RESTS_MS) : 0;
    const along = dropped && this.given.moves() ? (performance.now() - dropped.at) / dropped.takes : 1;
    if (!dropped || along >= 1) {
      this.dropped = undefined;
      return { isLaid, lies, now: lies, lifted: 0, rests };
    }
    const eased = 1 - (1 - along) ** 3;
    const { from } = dropped;
    return { isLaid, lies, now: { x: towards(from.x, lies.x, eased), y: towards(from.y, lies.y, eased), wide: towards(from.wide, lies.wide, eased) }, lifted: 1 - eased, rests };
  }
}
