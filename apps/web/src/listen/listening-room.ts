import { callsBetween, type Cue, type LandName, placesFrom, type Shown, shownAt } from "@yogananda/core";
import { StaysAwake } from "../altar/awake.ts";
import { turnScreen, upright } from "../altar/sideways.ts";
import { rename } from "../icons/names.ts";
import type { voice } from "../line/voice.ts";
import { regain } from "../world/regain.ts";
import type { Stage } from "../world/stage.ts";
import type { Telling } from "../world/telling.ts";

/** The month of the story's sky. */
const AUTUMN = 10;
/** How far the eye wanders by itself, slowly, so that the near moves before the far. */
const LOOKS = { x: 0.8, y: 0.4 };
/** How much darker the world is while someone is seen. */
const BEHIND_A_FACE = 0.55;
/** How long the bar stays after a touch. */
const STAYS_MS = 4500;
/** Sentences of more letters than these are set smaller, and smaller still. */
const LONG = [150, 300];
const STILL_REDRAWS_MS = 1000;
/** A place is made this long before the voice comes to it, and this many are up at once. A phone couldn't hold a whole chapter's. */
const [AHEAD_S, MOST_UP] = [100, 3];
/** How long a place takes to come up that wasn't ready in time, and how long after one that didn't load it is asked for again. */
const [COMES_S, AGAIN_MS] = [2.5, 15_000];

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
  private isMaking = false;
  /** When a place that didn't load was last asked for. */
  private readonly failed = new Map<LandName, number>();
  /** How far the place that is told of has come, 0 to 1, if it wasn't ready in time. */
  private came = 0;
  private hides = 0;
  private readonly screen = new StaysAwake(document, navigator.wakeLock, () => undefined);
  private canvas: HTMLCanvasElement;
  private readonly words: HTMLElement;
  private readonly faces: HTMLElement;
  private readonly moonlight: HTMLElement;
  private readonly turn: HTMLButtonElement;
  private readonly upright = upright();
  /** Whether the whole screen was turned for the room, or only the room in an upright phone. */
  private turned: "screen" | "room" | undefined;

  constructor(
    private readonly section: HTMLElement,
    private readonly heard: Heard,
    /** How far the lamp has gone down for the night, 0 to 1. */
    private readonly lowered: () => number,
  ) {
    const find = <T extends HTMLElement>(selector: string) => section.querySelector<T>(selector)!;
    [this.canvas, this.words, this.faces, this.moonlight, this.turn] = [find<HTMLCanvasElement>("[data-world]"), find("[data-spoken]"), find("[data-faces]"), find(".moonlight"), find<HTMLButtonElement>("[data-turn]")];
    this.watchTheCanvas();
    /* Whoever listens isn't taken out of the chapter. */
    regain({ isGone: () => this.stage?.isGone ?? false, mayBeginAgain: () => false, goOn: () => this.renew() });
    addEventListener("resize", () => this.stage?.remeasure());
    this.turn.addEventListener("click", () => void (this.turned ? this.standUp() : this.layDown()));
    this.upright.addEventListener("change", () => (this.turned === "room" ? this.standUp() : this.showTurn()));
    document.addEventListener("fullscreenchange", () => !document.fullscreenElement && this.turned === "screen" && this.standUp());
    this.showTurn();
    for (const stirs of ["pointerdown", "pointermove", "keydown", "focusin"]) addEventListener(stirs, () => this.isOpen && this.showBar());
  }

  private watchTheCanvas(): void {
    this.canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
    this.canvas.addEventListener("webglcontextrestored", () => this.stage?.restart());
  }

  private renew(): void {
    this.canvas = this.stage!.renew();
    this.watchTheCanvas();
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
    this.drawnAt = performance.now();
    this.frame = requestAnimationFrame(this.step);
  }

  close(): void {
    if (!this.isOpen) return;
    cancelAnimationFrame(this.frame);
    clearTimeout(this.hides);
    this.section.hidden = true;
    this.standUp();
    this.words.replaceChildren();
    delete document.documentElement.dataset["listening"];
    this.stayAwake(false);
  }

  private async layDown(): Promise<void> {
    const hasTurned = await turnScreen(document, screen.orientation);
    if (!this.isOpen) {
      if (hasTurned) void document.exitFullscreen();
      return;
    }
    this.turned = hasTurned ? "screen" : "room";
    if (!hasTurned) document.documentElement.dataset["sideways"] = "";
    this.showTurn();
  }

  private standUp(): void {
    if (this.turned === "screen" && document.fullscreenElement) void document.exitFullscreen();
    delete document.documentElement.dataset["sideways"];
    this.turned = undefined;
    this.showTurn();
  }

  private showTurn(): void {
    this.turn.hidden = !this.turned && !this.upright.matches;
    rename(this.turn, this.turned ? "Stand it up again" : "Turn it on its side");
    this.stage?.remeasure();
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
    if (document.documentElement.dataset["listening"] !== "") document.documentElement.dataset["listening"] = "";
    clearTimeout(this.hides);
    this.hides = window.setTimeout(() => {
      if (document.querySelector(".bar .choice[open]")) return this.showBar();
      document.documentElement.dataset["listening"] = "alone";
    }, STAYS_MS);
  }

  /** The first place is made at once, because the lamp stands before it, and each other one while the voice is on its way there. */
  private async makePlaces(): Promise<void> {
    const wanted = placesFrom(this.cues, this.heard.time, AHEAD_S) as LandName[];
    const missing = wanted.find((land) => !this.stage?.has(land) && performance.now() - (this.failed.get(land) ?? -Infinity) > AGAIN_MS);
    if (!missing || this.isMaking) return;
    this.isMaking = true;
    try {
      const [{ Stage }, { makeRoom }] = await drawing();
      this.stage ??= new Stage(this.canvas, { still: () => less.matches, moment: () => this.moment(), telling: () => this.telling(), color: () => this.shown.color });
      const { stage } = this;
      const spare = stage.places.filter((land) => land !== stage.here && !wanted.includes(land as LandName));
      spare.slice(0, Math.max(0, stage.places.length + 1 - MOST_UP)).forEach((land) => stage.remove(land));
      await stage.add(missing, makeRoom(missing, this.section));
      stage.here ||= missing;
      await stage.warm(missing);
    } catch (error) {
      /* Without it there are still the words, the faces and the dark. */
      console.error(error);
      this.failed.set(missing, performance.now());
    } finally {
      this.isMaking = false;
    }
  }

  /** The addresses of whatever a chapter's places need that the altars don't. */
  static async filesOf(main: HTMLElement): Promise<string[]> {
    if (!ListeningRoom.has(main)) return [];
    const cues = JSON.parse(main.querySelector("[data-cues]")!.textContent!) as Cue[];
    const [, { filesFor }] = await drawing();
    return (await Promise.all((placesFrom(cues, 0, Infinity) as LandName[]).map(filesFor))).flat();
  }

  private moment() {
    const seconds = performance.now() / 1000;
    return { hour: this.shown.hour % 24, month: AUTUMN, still: 0, looks: { x: LOOKS.x * Math.sin(seconds * 0.036), y: LOOKS.y * Math.sin(seconds * 0.027 + 1) } };
  }

  private telling(): Telling {
    const { inward, light, wonder, near, fire, clouds, rain, melts, seenHow } = this.shown;
    const up = this.shown.up * smooth(this.came);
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
      story: { wonder, near, bright: up * (1 - inward) * (1 - BEHIND_A_FACE * seenHow), fire, calls: this.calls, clouds, rain, melts },
    };
  }

  private readonly step = (now: number): void => {
    this.frame = requestAnimationFrame(this.step);
    const { time } = this.heard;
    if (callsBetween(this.cues, this.heardAt, time)) this.calls += 1;
    this.heardAt = time;
    this.shown = shownAt(this.cues, time);
    this.showFace();
    void this.makePlaces();
    const { stage } = this;
    if (!stage || (less.matches && now - this.drawnAt < STILL_REDRAWS_MS)) return;
    const { place } = this.shown;
    if (place && place !== stage.here && stage.has(place)) [stage.here, this.came] = [place, 0];
    this.came = place === stage.here ? Math.min(1, this.came + (now - this.drawnAt) / 1000 / COMES_S) : 0;
    if (stage.step(now, this.drawnAt)) this.drawnAt = now;
  };

  private showFace(): void {
    const { seen, seenHow, moonlight, inward } = this.shown;
    for (const face of this.faces.children as HTMLCollectionOf<HTMLElement>) face.style.opacity = face.dataset["face"] === seen ? String(seenHow * (1 - inward)) : "0";
    this.moonlight.style.opacity = String(moonlight * (0.8 + 0.2 * Math.sin(performance.now() / 2300)));
  }
}
