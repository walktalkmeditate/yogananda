import { drawBlossom, KINDS, SHEET } from "./blossom.ts";
import { rename } from "../icons/names.ts";
import type { FlowerLight } from "./garland.ts";

const MOVED_PX = 6;
/** How far outside a picture a flower may be let go and still be laid before it, as a share of its width. */
const NEAR = 0.3;
const FULL_LIGHT = "rgb(255,142,30)";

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
  private lying = 0;
  private shown = "";
  private held: { id: number; x: number; y: number; far: number } | undefined;

  constructor(
    private readonly button: HTMLButtonElement,
    private readonly section: HTMLElement,
    private readonly given: Given,
  ) {
    this.icons = [...section.querySelectorAll<HTMLElement>("[data-icon]")];
    this.canvas.ariaHidden = "true";
    button.append(this.canvas);
    const sizes = new ResizeObserver(() => this.settle());
    for (const part of [section, section.querySelector(".words")!]) sizes.observe(part);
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
    this.button.style.transform = `translate(${clientX - held.x}px, ${clientY - held.y}px)`;
  }

  private letGo({ clientX, clientY }: PointerEvent): void {
    const moved = (this.held?.far ?? 0) >= MOVED_PX;
    this.putBack();
    if (!moved) return;
    this.button.dataset["dropped"] = "";
    const from = this.button.getBoundingClientRect();
    const under = this.icons.find((icon) => {
      const { left, right, top, bottom, width } = icon.getBoundingClientRect();
      return clientX > left - width * NEAR && clientX < right + width * NEAR && clientY > top - width * NEAR && clientY < bottom + width * NEAR;
    });
    if (under) this.given.bring(under.dataset["icon"]!);
    this.settle();
    /* It comes down from where the hand let it go. */
    const to = this.button.getBoundingClientRect();
    if (under) this.button.animate([{ transform: `translate(${clientX - to.x - to.width / 2}px, ${clientY - to.y - to.height / 2}px)` }, { transform: "none" }], { duration: 620, easing: "cubic-bezier(.2,.8,.2,1)" });
    else this.button.animate([{ transform: `translate(${clientX - from.x - from.width / 2}px, ${clientY - from.y - from.height / 2}px)` }, { transform: "none" }], { duration: 480, easing: "cubic-bezier(.2,.8,.2,1)" });
  }

  private putBack(): void {
    this.held = undefined;
    delete this.button.dataset["held"];
    this.button.style.transform = "";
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
    const box = this.section.getBoundingClientRect();
    const pictures = this.icons.map((icon) => icon.querySelector(".picture")!.getBoundingClientRect());
    const lamps = this.icons.map((icon) => icon.querySelector(".lamp")!.getBoundingClientRect());
    if (!box.width || !pictures[0]?.width) return;
    const before = this.given.before();
    const laid = this.icons.findIndex((icon) => icon.dataset["icon"] === before);
    const lowest = Math.max(...lamps.map(({ bottom }) => bottom));
    const row = pictures.filter((_, i) => lowest - lamps[i]!.bottom < 2);
    const size = Math.min(...pictures.map(({ width }) => width));
    let spot: { x: number; y: number; wide: number };
    if (laid >= 0) {
      const { left, width, bottom } = pictures[laid]!;
      spot = { x: left + width * 0.24, y: bottom + width * 0.075, wide: size * 0.62 };
    } else if (row.length === 2) {
      /* Upright, there is room on the ledge between the lower two. */
      const [a, b] = row.sort((one, other) => one.left - other.left) as [DOMRect, DOMRect];
      spot = { x: (a.right + b.left) / 2, y: lowest, wide: size * 0.86 };
    } else {
      /* In a row it lies past the last of them, in what room there is beside the lamp. */
      const last = row.reduce((most, one) => (one.right > most.right ? one : most));
      const free = box.right - Math.max(...lamps.map(({ right }) => right));
      const wide = Math.min(size * 0.72, free * 0.92);
      spot = { x: Math.min(box.right - free * 0.03 - wide / 2, last.right + size * 0.38), y: lowest, wide };
    }
    this.wide = spot.wide;
    const high = (spot.wide * SHEET.high) / SHEET.wide;
    Object.assign(this.button.style, { width: `${spot.wide}px`, height: `${high}px`, left: `${spot.x - spot.wide / 2 - box.left}px`, top: `${spot.y - high * 0.93 - box.top}px` });
    this.button.toggleAttribute("data-laid", laid >= 0);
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
