/** In seconds: how long to be still before color comes, how long it takes, and how long it takes to leave someone who moves. */
const [WAITS, COMES, GOES] = [4, 26, 14];

/** The world is black and white until someone sits still. Then color comes into it. */
export class Coloring {
  /** How far it is here, 0 to 1. */
  here = 0;

  step(still: number, seconds: number): void {
    this.here = Math.min(1, Math.max(0, this.here + (still > WAITS ? seconds / COMES : still < 1 ? -seconds / GOES : 0)));
  }
}
