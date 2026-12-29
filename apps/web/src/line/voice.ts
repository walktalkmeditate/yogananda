const LEVELS_A_SECOND = 20;
const [RISES_S, FALLS_S] = [0.06, 0.3];

/** The one voice on the page. It speaks only when asked, and says one thing at a time. */
class Voice {
  /** What is being said now, by its address. */
  saying: string | undefined;
  /** What was said last, whose light may still be settling. */
  lately: string | undefined;
  private readonly audio = new Audio();
  /** How loud the recording is as it goes, 0 to 99. */
  private levels: number[] = [];
  private eased = 0;
  private askedAt = 0;
  private readonly watchers = new Set<() => void>();

  constructor() {
    for (const over of ["ended", "pause"]) this.audio.addEventListener(over, () => this.become(undefined));
    /* A phone's lock screen can start it again by itself. */
    this.audio.addEventListener("play", () => this.become(this.lately));
  }

  onChange(watcher: () => void): void {
    this.watchers.add(watcher);
  }

  /** Says a recording, from a moment in it. Whether the voice could start. */
  async say(address: string, from = 0): Promise<boolean> {
    if (this.lately !== address || this.audio.error) {
      this.audio.src = address;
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
      const failed = this.saying === address;
      if (failed) this.become(undefined);
      return !failed;
    }
  }

  hush(): void {
    this.audio.pause();
  }

  /** How far into its recording it is, in seconds. */
  get time(): number {
    return this.audio.currentTime;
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

  /** The flame can wait for this: the voice is heard with or without it. */
  private async follow(address: string): Promise<void> {
    const track = await fetch(address.replace(/mp3$/, "json")).then((found) => found.json() as Promise<{ levels: number[] }>).catch(() => undefined);
    if (track && this.lately === address) this.levels = track.levels;
  }
}

export const voice = new Voice();
