/** In seconds: how long it takes to come up, to lower its hood, and to slide away, and how long it waits for someone to clap. */
const [RISES, LOWERS, SLIDES, WAITS] = [1.6, 2, 7, 32];
/** Claps in rhythm come this far apart, and it takes this many. */
const [SOONEST, LATEST, CLAPS] = [0.16, 1.3, 4];

/** The cobra at Puri. It comes up with its hood spread, stops for someone who claps in rhythm, and slides away. */
export class Cobra {
  /** How far it has come up, how far its hood is spread, and how far it has slid away, each 0 to 1. */
  up = 0;
  hood = 0;
  gone = 0;
  isHere = false;
  isCharmed = false;
  private leaves = false;
  private waited = 0;
  private claps = 0;
  private sinceClap = Infinity;

  rise(): void {
    if (this.isHere) return;
    Object.assign(this, { up: 0, hood: 0, gone: 0, isHere: true, isCharmed: false, leaves: false, waited: 0, claps: 0, sinceClap: Infinity });
  }

  clap(): void {
    if (!this.isHere || this.leaves || this.sinceClap < SOONEST) return;
    this.claps = this.sinceClap <= LATEST ? this.claps + 1 : 1;
    this.sinceClap = 0;
    if (this.claps >= CLAPS) this.isCharmed = this.leaves = true;
  }

  step(seconds: number): void {
    if (!this.isHere) return;
    this.sinceClap += seconds;
    this.waited += seconds;
    if (this.waited > WAITS) this.leaves = true;
    if (!this.leaves) {
      this.up = Math.min(1, this.up + seconds / RISES);
      this.hood = Math.min(1, Math.max(0, this.hood + (this.up > 0.5 ? seconds / (RISES / 2) : 0)));
      return;
    }
    this.hood = Math.max(0, this.hood - seconds / LOWERS);
    if (this.hood > 0) return;
    this.up = Math.max(0, this.up - seconds / LOWERS);
    this.gone = Math.min(1, this.gone + seconds / SLIDES);
    if (this.gone === 1) this.isHere = false;
  }
}
