/** In seconds: how long to ask, and how quickly it is forgotten once the hand is taken away. */
const [ASKS, FORGETS] = [2.4, 1.2];

/** Hands held to a photograph that hasn't let itself be taken. */
export class Asking {
  /** How far the asking has come, 0 to 1. */
  far = 0;
  asked = false;

  step(held: boolean, seconds: number): void {
    if (this.asked) return;
    this.far = Math.min(1, Math.max(0, this.far + (held ? seconds / ASKS : -seconds / FORGETS)));
    this.asked = this.far === 1;
  }
}
