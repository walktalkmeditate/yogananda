import { BELL } from "../sound/bell.ts";
import { heardAt } from "../sound/from.ts";

const LEVELS_A_SECOND = 20;
const [RISES_S, FALLS_S] = [0.06, 0.3];

/** The one voice on the page. It speaks only when asked, and says one thing at a time. */
class Voice {
  /** What is being said now, by its address. */
  saying: string | undefined;
  /** What was said last, whose light may still be settling. */
  lately: string | undefined;
  /** Whether it fell silent because its recording could not be loaded. */
  broken = false;
  private readonly audio = new Audio();
  /** How loud the recording is as it goes, 0 to 99. */
  private levels: number[] = [];
  private eased = 0;
  private askedAt = 0;
  private readonly watchers = new Set<() => void>();
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.audio.addEventListener("ended", () => this.become(undefined));
    /* A browser says that a recording has stopped just before it says that it has ended. */
    this.audio.addEventListener("pause", () => this.audio.ended || this.become(undefined));
    /* A phone's lock screen can start it again by itself. */
    this.audio.addEventListener("play", () => this.become(this.lately));
    this.audio.addEventListener("error", () => {
      this.broken = true;
      this.become(undefined);
    });
    this.audio.addEventListener("timeupdate", () => this.listeners.forEach((listener) => listener()));
  }

  /** Calls back whenever it starts or falls silent, until what this returns is called. */
  onChange(watcher: () => void): () => void {
    this.watchers.add(watcher);
    return () => void this.watchers.delete(watcher);
  }

  /** Calls back a few times a second while it speaks, even on a page that nobody sees. */
  onMove(listener: () => void): void {
    this.listeners.add(listener);
  }

  /** Says a recording, from a moment in it. Whether the voice could start. */
  async say(address: string, from = 0): Promise<boolean> {
    this.broken = false;
    if (this.lately !== address || this.audio.error) {
      this.audio.src = heardAt(address);
      this.levels = [];
      this.lately = address;
      void this.follow(address);
    }
    this.audio.currentTime = from;
    this.become(address);
    try {
      await this.audio.play();
      return true;
    } catch {
      if (this.lately !== address) return true;
      this.become(undefined);
      return false;
    }
  }

  hush(): void {
    this.audio.pause();
  }

  /** How fast it speaks, for this recording and the ones after it. The pitch stays the same. */
  set speed(times: number) {
    this.audio.defaultPlaybackRate = times;
    this.audio.playbackRate = times;
  }

  get speed(): number {
    return this.audio.playbackRate;
  }

  /** How loud it is, 0 to 1. An iPhone doesn't let a page change that. */
  set loud(much: number) {
    this.audio.volume = much;
  }

  /** How far into its recording it is, in seconds. */
  get time(): number {
    return this.audio.currentTime;
  }

  /** How long its recording is, in seconds, or 0 while nobody knows. */
  get long(): number {
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
  }

  get finished(): boolean {
    return this.audio.ended;
  }

  /** How strongly the voice sounds at this moment, 0 to 1, eased so that a flame can follow it. */
  get level(): number {
    const now = performance.now();
    const seconds = Math.min(0.1, (now - this.askedAt) / 1000);
    this.askedAt = now;
    const loud = this.saying ? (this.levels[Math.floor(this.audio.currentTime * LEVELS_A_SECOND)] ?? 0) / 99 : 0;
    this.eased += (loud - this.eased) * (1 - Math.exp(-seconds / (loud > this.eased ? RISES_S : FALLS_S)));
    return this.eased;
  }

  private become(saying: string | undefined): void {
    this.saying = saying;
    this.watchers.forEach((watcher) => watcher());
  }

  /** The flame can wait for this: the voice is heard with or without it. A bell has no such track. */
  private async follow(address: string): Promise<void> {
    if (address === BELL) return;
    const track = await fetch(heardAt(address.replace(/mp3$/, "json"))).then((found) => found.json() as Promise<{ levels: number[] }>).catch(() => undefined);
    if (track && this.lately === address) this.levels = track.levels;
  }
}

export const voice = new Voice();
