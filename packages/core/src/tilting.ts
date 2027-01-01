/** How a phone is turned in a hand, in radians a second: its right side away from whoever holds it, and its top toward them. */
export interface Turned {
  across: number;
  up: number;
}

/** In radians: what it takes to look as far around as one can, nearly. */
const FULL = 0.42;
/** In seconds: how soon the eye follows, which hides how a hand trembles, and how soon any way to hold the phone is the one that looks straight ahead. */
const [FOLLOWS_S, RETURNS_S] = [0.07, 5];

/**
 * An altar on a phone is a window. Whoever turns the window looks through it from the side, and sees around what stands there.
 * Only the turning counts, so it is the same for a phone in a hand, on a stand, or held over somebody who lies down.
 */
export class Tilting {
  /** Where the eye is, -1 to 1 across and up. 0 is straight in front. */
  readonly eye = { x: 0, y: 0 };
  private across = 0;
  private up = 0;

  turned({ across, up }: Turned, seconds: number): void {
    const stays = Math.exp(-seconds / RETURNS_S);
    this.across = (this.across + across * seconds) * stays;
    this.up = (this.up + up * seconds) * stays;
    const follows = 1 - Math.exp(-seconds / FOLLOWS_S);
    this.eye.x += (-Math.tanh(this.across / FULL) - this.eye.x) * follows;
    this.eye.y += (Math.tanh(this.up / FULL) - this.eye.y) * follows;
  }
}
