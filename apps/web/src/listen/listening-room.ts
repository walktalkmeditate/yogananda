import { callsBetween, type Cue, type LandName, type Shown, shownAt } from "@yogananda/core";
import { StaysAwake } from "../altar/awake.ts";
import type { voice } from "../line/voice.ts";
import type { Stage } from "../world/stage.ts";
import type { Telling } from "../world/telling.ts";

/** The month of the story's sky. */
const AUTUMN = 10;
/** How much darker the world is while someone is seen. */
const BEHIND_A_FACE = 0.55;
/** How long the bar stays after a touch. */
const STAYS_MS = 4500;
/** Sentences of more letters than these are set smaller, and smaller still. */
const LONG = [150, 300];
const STILL_REDRAWS_MS = 1000;

/** What draws the lands is large, so a page that is only read doesn't fetch it. */
const drawing = () => Promise.all([import("../world/stage.ts"), import("../world/rooms.ts")]);

const less = matchMedia("(prefers-reduced-motion: reduce)");
const smooth = (t: number): number => {
  const within = Math.min(1, Math.max(0, t));
  return within * within * (3 - 2 * within);
};
const nothing = { stir: 0, near: 0, open: 0 };

/** What the room needs of the page's one voice. */
export type Heard = Pick<typeof voice, "time" | "level">;

/** The place behind the voice. What it shows depends only on how far into the chapter the voice is. */
export class ListeningRoom {
  private cues: Cue[] = [];
  private shown: Shown = shownAt([], 0);
  private stage: Stage | undefined;
  private frame = 0;
  private drawnAt = 0;
  private heardAt = 0;
  private calls = 0;
  private hides = 0;
  private readonly screen = new StaysAwake(document, navigator.wakeLock, () => undefined);
  private readonly canvas: HTMLCanvasElement;
  private readonly words: HTMLElement;
  private readonly faces: HTMLElement;
  private readonly moonlight: HTMLElement;

  constructor(
    private readonly section: HTMLElement,
    private readonly heard: Heard,
    /** How far the lamp has gone down for the night, 0 to 1. */
    private readonly lowered: () => number,
  ) {
    const find = <T extends HTMLElement>(selector: string) => section.querySelector<T>(selector)!;
    [this.canvas, this.words, this.faces, this.moonlight] = [find<HTMLCanvasElement>("[data-world]"), find("[data-spoken]"), find("[data-faces]"), find(".moonlight")];
    this.canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
    this.canvas.addEventListener("webglcontextrestored", () => this.stage?.restart());
    addEventListener("resize", () => this.stage?.remeasure());
    for (const stirs of ["pointerdown", "pointermove", "keydown", "focusin"]) addEventListener(stirs, () => this.isOpen && this.showBar());
  }

  get isOpen(): boolean {
    return !this.section.hidden;
  }

  /** Fetches what the room is drawn with, so that it is here when the voice begins. */
  prepare(): void {
    void drawing().catch(() => undefined);
  }

  /** Whether a chapter has scenes to show. */
  static has(main: HTMLElement): boolean {
    return main.querySelector("[data-cues]") !== null;
  }

  open(main: HTMLElement): void {
    this.cues = JSON.parse(main.querySelector("[data-cues]")!.textContent!) as Cue[];
    this.faces.replaceChildren(main.querySelector<HTMLTemplateElement>("[data-face-of]")!.content.cloneNode(true));
    if (this.isOpen) return;
    this.section.hidden = false;
    this.showBar();
    void this.makeLands();
    this.drawnAt = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }

  close(): void {
    if (!this.isOpen) return;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.hides);
    this.section.hidden = true;
    this.words.replaceChildren();
    delete document.documentElement.dataset["listening"];
    this.stayAwake(false);
  }

  /** The screen stays on only while there is something to hear. */
  stayAwake(on: boolean): void {
    void (on && this.isOpen ? this.screen.keep() : this.screen.letGo());
  }

  /** Shows what the voice says now, or nothing. */
  say(...said: (Node | string)[]): void {
    for (const before of this.words.children) {
      before.setAttribute("data-gone", "");
      setTimeout(() => before.remove(), 700);
    }
    if (!said.length) return;
    const one = document.createElement("p");
    one.append(...said);
    one.dataset["long"] = String(LONG.filter((letters) => one.textContent!.length > letters).length);
    this.words.append(one);
  }

  private showBar(): void {
    document.documentElement.dataset["listening"] = "";
    clearTimeout(this.hides);
    this.hides = window.setTimeout(() => {
      if (document.querySelector(".bar .choice[open]")) return this.showBar();
      document.documentElement.dataset["listening"] = "alone";
    }, STAYS_MS);
  }

  /** The first land is made at once, because the lamp stands before it, and each other one while the voice is on its way there. */
  private async makeLands(): Promise<void> {
    const lands = [...new Set(this.cues.flatMap(({ place }) => (place && place !== "dark" ? [place as LandName] : [])))];
    try {
      const [{ Stage }, { makeRoom }] = await drawing();
      this.stage ??= new Stage(this.canvas, { still: () => less.matches, moment: () => this.moment(), telling: () => this.telling(), color: () => this.shown.color });
      for (const land of lands) {
        this.stage.here ||= land;
        if (!this.stage.has(land)) await this.stage.add(land, makeRoom(land, this.section));
        await this.stage.warm(land);
      }
    } catch (error) {
      /* Without it there are still the words, the faces and the dark. */
      console.error(error);
    }
  }

  private moment() {
    return { hour: this.shown.hour % 24, month: AUTUMN, still: 0, looks: { x: 0, y: 0 } };
  }

  private telling(): Telling {
    const { up, inward, light, wonder, near, fire, seenHow } = this.shown;
    const bright = 1 - 0.6 * this.lowered();
    return {
      lit: [(0.85 + 0.3 * this.heard.level) * bright],
      voice: this.heard.level,
      offering: 0,
      speaks: 0,
      waits: false,
      arati: 0,
      inward: Math.max(inward, BEHIND_A_FACE * seenHow),
      /* Nothing of the land is seen from inside its wonder. */
      hidden: Math.max(1 - up, inward, smooth((near - 0.55) / 0.4)),
      awake: 0,
      open: 0,
      risen: 0,
      glass: light,
      mood: () => nothing,
      offered: [],
      feast: false,
      story: { wonder, near, bright: up * (1 - inward) * (1 - BEHIND_A_FACE * seenHow), fire, calls: this.calls },
    };
  }

  private readonly step = (now: number): void => {
    this.frame = requestAnimationFrame(this.step);
    const { time } = this.heard;
    if (callsBetween(this.cues, this.heardAt, time)) this.calls += 1;
    this.heardAt = time;
    this.shown = shownAt(this.cues, time);
    this.showFace();
    const { stage } = this;
    if (!stage || (less.matches && now - this.drawnAt < STILL_REDRAWS_MS)) return;
    if (this.shown.place && stage.has(this.shown.place)) stage.here = this.shown.place;
    if (stage.step(now, this.drawnAt)) this.drawnAt = now;
  };

  private showFace(): void {
    const { seen, seenHow, moonlight, inward } = this.shown;
    for (const face of this.faces.children as HTMLCollectionOf<HTMLElement>) face.style.opacity = face.dataset["face"] === seen ? String(seenHow * (1 - inward)) : "0";
    this.moonlight.style.opacity = String(moonlight * (0.8 + 0.2 * Math.sin(performance.now() / 2300)));
  }
}
