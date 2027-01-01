import { dayKey, dayName, Flame, natureOf, type Saved } from "@yogananda/core";
import { onSaves, saves } from "../line/deeds.ts";
import { room } from "../scenes/room.ts";
import { draw, type Lamp } from "../lamps/drawing.ts";

/** The lamps are lit one after another, from January down to today. */
const LIGHTING_MS = 2600;
const CATCHES_MS = 500;
const TODAY_SIZE = 1.75;
/** With so many of them, each lets go of a wisp only now and then. */
const SELDOM = 0.03;
/** How far the wick is above the foot of its link, which leaves room for the number under the lamp. */
const WICK_UP = 36;

const still = matchMedia("(prefers-reduced-motion: reduce)");
const today = dayKey(new Date());
const begun = performance.now();
const links = [...document.querySelectorAll<HTMLAnchorElement>("[data-lamp]")];
const lit = links.filter((link) => link.dataset["lamp"]! <= today).length;
const flames = new Map(links.map((link, i) => [link, new Flame(natureOf(i * 1.7 + 1, SELDOM))]));

/** The lamps standing on one step, and the canvas they are drawn on. */
class Step {
  seen = false;
  private readonly canvas = document.createElement("canvas");
  private readonly links: HTMLAnchorElement[];
  private spots: { link: HTMLAnchorElement; x: number; y: number }[] = [];

  constructor(row: HTMLElement) {
    this.links = links.filter((link) => row.contains(link));
    row.prepend(this.canvas);
    this.canvas.ariaHidden = "true";
    new ResizeObserver(() => this.measure()).observe(row);
    new IntersectionObserver(
      ([entry]) => {
        this.seen = entry?.isIntersecting ?? false;
        this.draw(performance.now(), 0);
      },
      { rootMargin: "80px" },
    ).observe(this.canvas);
  }

  private measure(): void {
    const box = this.canvas.getBoundingClientRect();
    const sharp = Math.min(2, devicePixelRatio);
    this.canvas.width = Math.round(box.width * sharp);
    this.canvas.height = Math.round(box.height * sharp);
    this.spots = this.links.map((link) => {
      const at = link.getBoundingClientRect();
      return { link, x: at.left + at.width / 2 - box.left, y: at.bottom - box.top - WICK_UP };
    });
    this.draw(performance.now(), 0);
  }

  draw(now: number, seconds: number): void {
    if (!this.seen || !this.canvas.width) return;
    const box = this.canvas.getBoundingClientRect();
    const air = room.from(box.left, box.top);
    const lamps = this.spots.map(({ link, x, y }): Lamp => {
      const flame = flames.get(link)!;
      if (seconds) flame.step(air.at(x / room.high, (y - 14) / room.high), seconds);
      const nth = links.indexOf(link);
      const turn = still.matches ? 1 : (now - begun - (nth / Math.max(1, lit)) * LIGHTING_MS) / CATCHES_MS;
      const size = link.dataset["lamp"] === today ? TODAY_SIZE : 1;
      return { x, y, size, light: nth < lit ? Math.min(1, Math.max(0, turn)) : 0, lean: flame.lean, height: flame.height, glow: flame.glow, wisp: flame.wisp, saved: savedDays.has(link.dataset["lamp"]!) };
    });
    draw(this.canvas, box.width, lamps);
  }
}

const daysOf = (all: Saved[]) => new Set(all.flatMap(({ day }) => day ?? []));
let savedDays = daysOf(saves());
const steps = [...document.querySelectorAll<HTMLElement>("[data-lamps]")].map((row) => new Step(row));
const drawAll = () => steps.forEach((step) => step.draw(performance.now(), 0));
onSaves(() => {
  savedDays = daysOf(saves());
  drawAll();
});
still.addEventListener("change", drawAll);

let drawnAt = begun;
const burn = (now: number) => {
  requestAnimationFrame(burn);
  const seconds = Math.min(0.05, (now - drawnAt) / 1000);
  drawnAt = now;
  if (still.matches) return;
  room.breathe(now);
  for (const step of steps) step.draw(now, seconds);
};
requestAnimationFrame(burn);

/* The line of the lamp under the pointer, or the one in focus. */
const telling = document.querySelector<HTMLElement>("[data-telling]")!;
const tell = (day: string) => {
  const line = document.querySelector(`[data-told="${day}"]`)!;
  telling.querySelector(".when")!.textContent = `${day === today ? "Today, " : ""}${dayName(day)}, ${line.querySelector(".who")!.textContent}`;
  telling.querySelector(".text")!.textContent = line.querySelector(".text")!.textContent;
  telling.dataset["shown"] = "";
};
const goToToday = document.querySelector<HTMLAnchorElement>("[data-today]")!;
goToToday.addEventListener("click", (event) => {
  event.preventDefault();
  document.getElementById(goToToday.hash.slice(1))!.scrollIntoView({ block: "center", behavior: still.matches ? "auto" : "smooth" });
});
for (const link of links) {
  const day = link.dataset["lamp"]!;
  if (day === today) {
    link.setAttribute("aria-current", "date");
    goToToday.textContent = `Today is ${dayName(day)}.`;
    goToToday.hash = link.id;
    goToToday.hidden = false;
  }
  for (const come of ["pointerenter", "focus"]) {
    link.addEventListener(come, () => {
      tell(day);
      flames.get(link)!.flare();
    });
  }
  for (const go of ["pointerleave", "blur"]) link.addEventListener(go, () => delete telling.dataset["shown"]);
}
