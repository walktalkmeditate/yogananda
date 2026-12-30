/** In seconds: how quickly it empties under a hand, how long to go on asking, how slowly the picture comes back, and how quickly if nobody asks. */
const [EMPTIES, ASKS, DEVELOPS, RETURNS] = [1.3, 2.4, 5, 0.9];

/** The photograph that wouldn't be taken. Under a hand it goes blank, as his plates did. Whoever goes on asking sees it let itself be taken. */
export class Plate {
  /** How far it has gone blank, and how far the asking has come, each 0 to 1. */
  blank = 0;
  asked = 0;
  private develops = false;

  /** Whether it has let itself be taken just now. */
  step(held: boolean, seconds: number): boolean {
    if (this.develops) {
      this.blank = Math.max(0, this.blank - seconds / DEVELOPS);
      this.asked = Math.max(0, this.asked - seconds);
      if (this.blank === 0 && !held) this.develops = false;
      return false;
    }
    if (!held) {
      this.blank = Math.max(0, this.blank - seconds / RETURNS);
      this.asked = 0;
      return false;
    }
    this.blank = Math.min(1, this.blank + seconds / EMPTIES);
    if (this.blank === 1) this.asked = Math.min(1, this.asked + seconds / ASKS);
    this.develops = this.asked === 1;
    return this.develops;
  }
}
