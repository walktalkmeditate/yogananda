import { wrap } from "./worlds.ts";

/** In a second: the fastest a push can make it, and how soon that wears off. */
const [FASTEST, WEARS_OFF] = [7, 2.6];
/** How much further two fingers bring it than they move. */
const PINCHES = 1.25;
/** A longer trip than this goes evenly, as one that somebody watches. */
const EVEN_FROM_S = 30;

/** How far somebody's eye is on the way out and in, and how it moves there. */
export class Way {
  private pace = 0;
  private trip: { from: number; to: number; along: number; seconds: number } | undefined;

  constructor(public far: number) {}

  /** Where it is on its round, and how far that is from the star, in radii of a year. */
  get at(): number {
    return wrap(this.far);
  }
  get away(): number {
    return Math.exp(this.at);
  }
  get isTravelling(): boolean {
    return this.trip !== undefined;
  }
  get isResting(): boolean {
    return !this.trip && Math.abs(this.pace) < 1e-3;
  }

  /** Where a trip leads that is under way. */
  get goal(): number | undefined {
    return this.trip?.to;
  }

  push(by: number): void {
    this.trip = undefined;
    this.pace = Math.max(-FASTEST, Math.min(FASTEST, this.pace + by));
  }

  /** Two fingers were this far apart, and now are this far. */
  pinch(before: number, now: number): void {
    this.trip = undefined;
    this.pace = 0;
    this.far += Math.log(before / now) * PINCHES;
  }

  travelTo(far: number, seconds: number): void {
    this.pace = 0;
    this.trip = { from: this.far, to: far, along: 0, seconds };
  }

  /** Leads a trip that is under way to another place. */
  aim(far: number): void {
    if (this.trip) this.trip.to = far;
  }

  /** At once. */
  goTo(far: number): void {
    this.stop();
    this.far = far;
  }

  stop(): void {
    this.pace = 0;
    this.trip = undefined;
  }

  step(seconds: number): void {
    const { trip } = this;
    if (trip) {
      trip.along = Math.min(1, trip.along + seconds / trip.seconds);
      const t = trip.along;
      this.far = trip.from + (trip.to - trip.from) * (trip.seconds > EVEN_FROM_S ? t : t * t * (3 - 2 * t));
      if (t < 1) return;
      this.far = trip.to;
      this.trip = undefined;
      return;
    }
    this.far += this.pace * seconds;
    this.pace *= Math.exp(-seconds * WEARS_OFF);
  }
}
