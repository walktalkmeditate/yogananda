/** In seconds: how long the world is seen in black and white, as it was photographed, and how long color takes to come. */
const [WAITS, COMES] = [1, 7];

/** The world is black and white when someone arrives, and then color comes into it and stays. */
export class Coloring {
  private since = 0;

  step(seconds: number): void {
    this.since += seconds;
  }

  /** How far color has come, 0 to 1. */
  get here(): number {
    return Math.min(1, Math.max(0, (this.since - WAITS) / COMES));
  }
}
