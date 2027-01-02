import { heardAt } from "../sound/from.ts";

/** In seconds, how long they take to rise and to fall. */
const [RISES_S, FALLS_S] = [1.7, 1];
const STEP_MS = 50;

/**
 * The chants, going on quietly behind the voice that reads the book, one after another. They are recorded as quiet as they
 * should be: an iPhone lets no page turn a sound down, and there the fading is only not heard.
 */
export class Behind {
  private readonly audio = new Audio();
  private wanted = false;
  /** How loud it has been made, 0 to 1. The sound itself can't be asked: on an iPhone it always says 1. */
  private loud = 0;
  private fading: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly chants: string[],
    private at: number,
    private readonly keepAt: (at: number) => void,
  ) {
    this.audio.preload = "none";
    this.audio.addEventListener("ended", () => {
      this.at = (this.at + 1) % this.chants.length;
      this.keepAt(this.at);
      this.load();
      if (this.wanted) void this.audio.play().catch(() => undefined);
    });
  }

  private load(): void {
    this.audio.src = heardAt(`/voice/chant-${this.chants[this.at % this.chants.length]}-behind.mp3`);
  }

  /** The book is no worse for a chant that doesn't load, so nothing is said about it. */
  play(): void {
    this.wanted = true;
    if (!this.audio.src || this.audio.error) this.load();
    this.audio.volume = this.loud;
    void this.audio.play().catch(() => undefined);
    this.fade();
  }

  rest(): void {
    this.wanted = false;
    this.fade();
  }

  /** On a page that nobody sees a clock ticks only once a second, so there it is done at once. */
  private fade(): void {
    clearInterval(this.fading);
    let before = performance.now();
    const move = (): void => {
      const now = performance.now();
      const passed = document.hidden ? Infinity : (now - before) / 1000;
      before = now;
      this.loud = Math.min(1, Math.max(0, this.loud + (this.wanted ? passed / RISES_S : -passed / FALLS_S)));
      this.audio.volume = this.loud;
      if (this.loud > 0 && this.loud < 1) return;
      clearInterval(this.fading);
      if (!this.wanted) this.audio.pause();
    };
    this.fading = setInterval(move, STEP_MS);
    if (document.hidden) move();
  }
}
