import { type Chant, inwardAt, type SungLine, sungAt } from "@yogananda/core";
import type { voice } from "../line/voice.ts";

/** What a chant needs of the page's one voice. */
export type Sounding = Pick<typeof voice, "saying" | "finished" | "time" | "level" | "onChange" | "say" | "hush">;
export type Stage = "together" | "softer" | "within" | "silence";

interface Shown {
  /** The line that is sung now, if there is one, and how many of its words have been. */
  sung(line: SungLine | undefined, words: number): void;
  /** Hears whenever it goes into another stage, begins or ends. */
  changed(stage: Stage | undefined): void;
}

const BELL = "/voice/bell.mp3";
/** How long the light takes to come back after a chant, in seconds. */
const COMES_BACK_S = 9;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** A chant at the altar, from its first word into the silence after it. */
export class Chanting {
  private chant: Chant | undefined;
  private address = "";
  private minutes = 0;
  private bellComes: ReturnType<typeof setTimeout> | undefined;
  private over = { from: 0, at: -Infinity };
  private last = "";
  private lastStage: Stage | undefined;

  constructor(
    private readonly voice: Sounding,
    private readonly shown: Shown,
  ) {
    voice.onChange(() => {
      if (!this.chant || this.bellComes || voice.saying === this.address) return;
      if (voice.finished) this.goSilent();
      else this.stop();
    });
  }

  /**
   * Begins a chant, with so many minutes of silence after it. Whether it could. A phone lets a sound begin only at the
   * touch itself, so the words come after it.
   */
  async begin(id: string, minutes: number): Promise<boolean> {
    this.stop();
    const address = `/voice/chant-${id}.mp3`;
    const told = fetch(`/voice/chant-${id}.json`)
      .then((found) => (found.ok ? (found.json() as Promise<Chant>) : undefined))
      .catch(() => undefined);
    const [sounds, chant] = await Promise.all([this.voice.say(address), told]);
    if (this.voice.saying !== address) return true;
    if (!sounds || !chant) {
      this.voice.hush();
      return false;
    }
    [this.address, this.minutes, this.chant] = [address, minutes, chant];
    this.step();
    return true;
  }

  get stage(): Stage | undefined {
    if (!this.chant) return undefined;
    const { softer, within, silence } = this.chant.stages;
    const { time } = this.voice;
    return this.bellComes || time >= silence ? "silence" : time >= within ? "within" : time >= softer ? "softer" : "together";
  }

  /** How far inward it has gone, 0 to 1. */
  get inward(): number {
    if (this.bellComes) return 1;
    if (this.chant) return inwardAt(this.chant, this.voice.time);
    const since = (performance.now() - this.over.at) / 1000 / COMES_BACK_S;
    return since < 1 ? this.over.from * (1 - smooth(Math.max(0, since))) : 0;
  }

  /** How strongly it sounds now, 0 to 1. */
  get level(): number {
    return this.chant && !this.bellComes ? this.voice.level : 0;
  }

  /** Shows what has changed since the last time it was asked. */
  step(): void {
    const { chant, stage } = this;
    const now = chant && !this.bellComes ? sungAt(chant, this.voice.time) : undefined;
    const as = now ? `${now.line} ${now.words}` : "";
    if (as !== this.last) this.shown.sung(now && chant!.lines[now.line], now?.words ?? 0);
    this.last = as;
    if (stage !== this.lastStage) this.shown.changed(stage);
    this.lastStage = stage;
  }

  stop(): void {
    if (!this.chant) return;
    this.end();
    if (this.voice.saying === this.address) this.voice.hush();
  }

  private goSilent(): void {
    if (!this.minutes) return this.end();
    this.bellComes = setTimeout(() => {
      this.end();
      void this.voice.say(BELL);
    }, this.minutes * 60_000);
    this.step();
  }

  private end(): void {
    this.over = { from: this.inward, at: performance.now() };
    clearTimeout(this.bellComes);
    this.bellComes = undefined;
    this.chant = undefined;
    this.step();
  }
}
