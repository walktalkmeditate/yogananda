import { RING } from "@yogananda/core";
import { StaysAwake } from "../altar/awake.ts";
import { type Blind, Eye } from "./eye.ts";
import { RingOfLamps, type Shown } from "./ring.ts";

const SAYS = {
  give: "Hold your flame out to a friend. In the app or at yogananda.app, they touch the two flames on their altar.",
  take: "Look at a friend’s flame.",
  forbidden: "Without the camera the altar can’t see a flame. You can allow it in the settings.",
  none: "There is no camera here to see a flame with.",
} as const satisfies Record<"give" | "take" | Blind, string>;
/** In seconds: how soon a lamp catches, and how long the flame that has come is seen before the altar is. */
const [CATCHES_S, STAYS_S] = [0.45, 1.5];
const DARK = RING.map(() => 0);
/** Somebody who was elsewhere with their phone comes back. By then it has given back what it took, or never will. */
const GIVES_BACK_MS = 600;

interface Altar {
  /** Whether its lamps burn, so that there is a flame to give. */
  burns(): boolean;
  /** A friend's flame has come. */
  comes(): void;
}

/** A flame is held out to a friend, or a friend's is looked for. It is made when somebody first asks for it. */
export class Passing {
  private readonly find = <T extends HTMLElement>(name: string): T => this.sheet.querySelector<T>(`[data-passing-${name}]`)!;
  private ring: RingOfLamps;
  private readonly screen = new StaysAwake(document, navigator.wakeLock, () => undefined);
  private eye: Eye | undefined;
  private way: "give" | "take" = "give";
  private sure = 0;
  /** How long the friend's flame has been here, in seconds. */
  private here: number | undefined;
  private shown: Shown = { shines: [...DARK], tall: 0, open: 0 };
  private drawnAt = 0;

  constructor(
    private readonly sheet: HTMLDialogElement,
    private readonly altar: Altar,
  ) {
    this.ring = new RingOfLamps(this.find<HTMLCanvasElement>("ring"));
    this.find("leave").addEventListener("click", () => sheet.close());
    this.find("give").addEventListener("click", () => this.go("give"));
    this.find("take").addEventListener("click", () => this.go("take"));
    sheet.addEventListener("close", () => this.leave());
    document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && setTimeout(() => void this.mend().catch(console.error), GIVES_BACK_MS));
  }

  prepare(): Promise<void> {
    return this.ring.prepare();
  }

  private async mend(): Promise<void> {
    if (this.ring.isGone) this.ring = await this.ring.renewed();
  }

  /** Whoever has a flame shows it, and whoever has none looks for one. */
  open(): void {
    void this.mend().catch(console.error);
    this.shown = { shines: [...DARK], tall: 0, open: 0 };
    this.sheet.style.setProperty("--middle", `${RingOfLamps.middle * 100}%`);
    this.sheet.showModal();
    void this.screen.keep();
    this.go(this.altar.burns() ? "give" : "take");
    this.drawnAt = performance.now();
    requestAnimationFrame(this.draw);
  }

  private go(way: "give" | "take"): void {
    this.way = way;
    this.eye?.shut();
    this.eye = this.here = undefined;
    this.sure = 0;
    delete this.sheet.dataset["sees"];
    this.say(SAYS[way]);
    this.find("give").hidden = way === "give" || !this.altar.burns();
    this.find("take").hidden = way === "take";
    if (way === "take") void this.look();
  }

  private async look(): Promise<void> {
    const eye = new Eye(this.find<HTMLVideoElement>("eye"), (sure) => this.sees(sure));
    this.eye = eye;
    const blind = await eye.open();
    if (this.eye !== eye) return;
    if (blind) return this.say(SAYS[blind]);
    this.sheet.dataset["sees"] = "";
  }

  private sees(sure: number): void {
    if (this.here !== undefined) return;
    this.sure = sure;
    if (sure < 1) return;
    this.here = 0;
    this.eye?.shut();
    delete this.sheet.dataset["sees"];
    navigator.vibrate?.([12, 90, 30]);
    this.say("");
  }

  private say(words: string): void {
    this.find("said").textContent = words;
  }

  /** The lamps that burn now. The surer the altar is, the more of them do, one after another. */
  private shines(i: number): number {
    if (this.here !== undefined) return 1;
    if (this.way === "give") return Number(RING[i]);
    return i < Math.round(this.sure * RING.length) ? 1 : 0;
  }

  private readonly draw = (now: number): void => {
    if (!this.sheet.open) return;
    requestAnimationFrame(this.draw);
    const seconds = Math.min(0.1, (now - this.drawnAt) / 1000);
    this.drawnAt = now;
    const { shown } = this;
    const toward = (from: number, to: number): number => from + Math.max(-seconds / CATCHES_S, Math.min(seconds / CATCHES_S, to - from));
    shown.shines = shown.shines.map((shine, i) => toward(shine, this.shines(i)));
    shown.tall = toward(shown.tall, Number(this.way === "give" || this.here !== undefined));
    shown.open = toward(shown.open, Number("sees" in this.sheet.dataset));
    this.ring.draw(shown, now);
    if (this.here === undefined) return;
    this.here += seconds;
    if (this.here < STAYS_S) return;
    this.sheet.close();
    this.altar.comes();
  };

  private leave(): void {
    this.eye?.shut();
    this.eye = undefined;
    void this.screen.letGo();
  }

  get isOpen(): boolean {
    return this.sheet.open;
  }
}
