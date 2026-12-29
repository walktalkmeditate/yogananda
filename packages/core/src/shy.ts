/**
 * Something that comes only once a visitor has been still for a while, and slips away when they move.
 * All times are in seconds.
 */
export class Shy {
  /** How far it is here, 0 to 1. */
  here = 0;
  /** How long since it started to come. */
  since = 0;
  private readonly waits: number;
  private readonly comes: number;
  private readonly goes: number;

  constructor({ waits, comes, goes }: { waits: number; comes: number; goes: number }) {
    this.waits = waits;
    this.comes = comes;
    this.goes = goes;
  }

  /** `still` is how long the visitor has been still. */
  step(still: number, seconds: number): void {
    const coming = still > this.waits;
    this.here = Math.min(1, Math.max(0, this.here + (coming ? seconds / this.comes : -seconds / this.goes)));
    this.since = this.here > 0 ? this.since + seconds : 0;
  }
}
