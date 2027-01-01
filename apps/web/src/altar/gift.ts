import { drawBlossom, KINDS, SHEET } from "./blossom.ts";
import { rename } from "../icons/names.ts";

const MOVED_PX = 6;
/** How far outside a picture a flower may be let go and still be laid before it, as a share of its width. */
const NEAR = 0.3;
/** How wide it is before a picture, as a share of the picture. */
const LAID = 0.52;
const FULL_LIGHT = "rgb(255,142,30)";

/** What lights the flower: the day, and the lamp beside it, each 0 to 1. */
export interface FlowerLight {
  day: number;
  lamp: number;
}

interface Given {
  /** Which of the flowers it is today, and a number of its own that settles how its petals lie. */
  day(): number;
  /** Who it lies before, if it has been brought. */
  before(): string | undefined;
  bring(before: string): void;
  /** What the button says it does now. */
  name(): string;
  /** How much of it has fallen, 0 to 1. */
  fallen(): number;
  light(before: string | undefined): FlowerLight;
  /** Who a visitor who can't drag it would bring it to first. */
  first(): string;
  /** A petal comes loose at this place in the window. */
  shed(x: number, y: number): void;
}

/** The one flower of the day. It waits on the ledge until it is laid before one of the five, by hand or by a press. */
export class DayFlower {
  private readonly canvas = document.createElement("canvas");
  private readonly icons: HTMLElement[];
  private wide = 0;
  /** How far from its slot on the ledge it lies, in pixels. */
  private at = { x: 0, y: 0 };
  private lying = 0;
  private shown = "";
  private held: { id: number; x: number; y: number; far: number } | undefined;

  constructor(
    private readonly button: HTMLButtonElement,
    section: HTMLElement,
    private readonly given: Given,
  ) {
    this.icons = [...section.querySelectorAll<HTMLElement>("[data-icon]")];
    this.canvas.ariaHidden = "true";
    button.append(this.canvas);
    new ResizeObserver(() => this.settle()).observe(section);
    button.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      button.removeAttribute("data-dropped");
      this.held = { id: event.pointerId, x: event.clientX, y: event.clientY, far: 0 };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", (event) => this.held?.id === event.pointerId && this.carry(event));
    button.addEventListener("pointerup", (event) => this.held?.id === event.pointerId && this.letGo(event));
    button.addEventListener("pointercancel", () => this.putBack());
    /* A press that moved nothing, and the same from a keyboard. */
    button.addEventListener("click", (event) => {
      if (event.detail === 0 || !button.hasAttribute("data-dropped")) this.pass();
      button.removeAttribute("data-dropped");
    });
  }

  private carry({ clientX, clientY }: PointerEvent): void {
    const { held } = this;
    if (!held) return;
    held.far = Math.max(held.far, Math.hypot(clientX - held.x, clientY - held.y));
    if (held.far < MOVED_PX) return;
    this.button.dataset["held"] = "";
    this.moveTo(clientX - held.x, clientY - held.y);
  }

  /** This far from where it lies. Moved apart from its size, so it stays under the finger at any. */
  private moveTo(x: number, y: number): void {
    this.button.style.translate = `${this.at.x + x}px ${this.at.y + y}px`;
  }

  /** Comes down to where it lies from this point of the page. */
  private fall(x: number, y: number, duration: number): void {
    const { left, top, width, height } = this.button.getBoundingClientRect();
    const from = `${this.at.x + x - left - width / 2}px ${this.at.y + y - top - height / 2}px`;
    this.button.animate([{ translate: from }, { translate: `${this.at.x}px ${this.at.y}px` }], { duration, easing: "cubic-bezier(.2,.8,.2,1)" });
  }

  private letGo({ clientX, clientY }: PointerEvent): void {
    const moved = (this.held?.far ?? 0) >= MOVED_PX;
    this.putBack();
    if (!moved) return;
    this.button.dataset["dropped"] = "";
    const under = this.icons.find((icon) => {
      const { left, right, top, bottom, width } = icon.getBoundingClientRect();
      return clientX > left - width * NEAR && clientX < right + width * NEAR && clientY > top - width * NEAR && clientY < bottom + width * NEAR;
    });
    if (under) this.given.bring(under.dataset["icon"]!);
    this.settle();
    this.fall(clientX, clientY, under ? 620 : 480);
  }

  private putBack(): void {
    this.held = undefined;
    delete this.button.dataset["held"];
    this.moveTo(0, 0);
  }

  /** Brings it to the first of them, or on to the next. */
  private pass(): void {
    const before = this.given.before();
    const at = this.icons.findIndex((icon) => icon.dataset["icon"] === before);
    this.given.bring(before ? this.icons[(at + 1) % this.icons.length]!.dataset["icon"]! : this.given.first());
    this.settle();
  }

  /** Puts it where it belongs just now: before someone, or waiting on the ledge. */
  settle(): void {
    rename(this.button, this.given.name());
    const { style } = this.button;
    style.translate = style.scale = "";
    this.at = { x: 0, y: 0 };
    const slot = this.button.getBoundingClientRect();
    if (!slot.width) return;
    this.wide = slot.width;
    const before = this.icons.find((icon) => icon.dataset["icon"] === this.given.before());
    if (before) {
      const [picture, lamp] = [".picture", ".lamp"].map((part) => before.querySelector(part)!.getBoundingClientRect()) as [DOMRect, DOMRect];
      const wide = picture.width * LAID;
      this.at = { x: picture.left + picture.width * 0.2 - slot.left - slot.width / 2, y: lamp.bottom - slot.bottom };
      this.moveTo(0, 0);
      style.scale = String(wide / slot.width);
    }
    this.button.toggleAttribute("data-laid", before !== undefined);
    this.draw();
  }

  /** Draws it again if its light has changed, or if a petal has fallen. */
  draw(): void {
    if (!this.wide) return;
    const { day, lamp } = this.given.light(this.given.before());
    const gone = this.given.fallen();
    const now = [this.given.day(), this.wide, day.toFixed(2), lamp.toFixed(1), gone.toFixed(2)].join();
    if (now === this.shown) return;
    const first = this.shown === "";
    this.shown = now;
    const ratio = Math.min(devicePixelRatio, 2);
    const scale = (this.wide / SHEET.wide) * ratio;
    this.canvas.width = Math.round(SHEET.wide * scale);
    this.canvas.height = Math.round(SHEET.high * scale);
    const ink = this.canvas.getContext("2d")!;
    ink.setTransform(scale, 0, 0, scale, 0, 0);
    const today = this.given.day();
    const lying = drawBlossom(ink, KINDS[today % KINDS.length]!, today, gone);

    /* By daylight it is silver, and the lamp gives it color, as it does the garlands. */
    const plain = document.createElement("canvas");
    plain.width = this.canvas.width;
    plain.height = this.canvas.height;
    const warm = plain.getContext("2d")!;
    warm.drawImage(this.canvas, 0, 0);
    warm.globalCompositeOperation = "multiply";
    warm.fillStyle = FULL_LIGHT;
    warm.fillRect(0, 0, plain.width, plain.height);
    warm.globalCompositeOperation = "destination-in";
    warm.drawImage(this.canvas, 0, 0);
    ink.setTransform(1, 0, 0, 1, 0, 0);
    ink.globalCompositeOperation = "source-atop";
    ink.fillStyle = `rgb(0 0 0 / ${0.92 - 0.86 * day})`;
    ink.fillRect(0, 0, plain.width, plain.height);
    ink.globalAlpha = Math.min(1, lamp * 1.15);
    ink.globalCompositeOperation = "lighter";
    ink.drawImage(plain, 0, 0);
    ink.globalAlpha = 1;
    ink.globalCompositeOperation = "source-over";

    if (!first && lying > this.lying) {
      const { left, top, width } = this.button.getBoundingClientRect();
      this.given.shed(left + width * 0.66, top);
    }
    this.lying = lying;
  }
}
