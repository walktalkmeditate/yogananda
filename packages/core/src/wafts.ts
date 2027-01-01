/** One breath of air on its way across: where the middle of it is, and which way it goes. */
interface Waft {
  way: 1 | -1;
  x: number;
  y: number;
  blows: number;
}

/** How a waft pushes at a point, and how close that is to the middle of it, 0 to 1. */
export interface Push {
  across: number;
  down: number;
  close: number;
}

/** How far it reaches, how fast it goes, and how softly and how hard it blows, in window heights. */
const [REACH, PACE, BLOWS] = [0.36, 0.34, [0.13, 0.26]] as const;
const OUT_OF_SIGHT = REACH * 1.3;
/** In seconds: how soon the first one comes and how long it is from one to the next, each at least and at most. */
const [FIRST_S, NEXT_S] = [[14, 32], [45, 90]] as const;
/** Once it is as calm as this, none comes until that is over. */
const HELD_BACK = 0.9;
const NOTHING: Push = { across: 0, down: 0, close: 0 };

/** Every minute or so a breath of air crosses the window, as one rolling pocket of it. Everything in its way feels it in turn. */
export class Wafts {
  private now: Waft | undefined;
  private due: number;
  private readonly wide: number;
  private readonly roll: () => number;

  /** `wide` is how wide the window is. `roll` gives numbers from 0 to 1. */
  constructor(wide: number, roll: () => number) {
    this.wide = wide;
    this.roll = roll;
    this.due = this.between(FIRST_S);
  }

  get isPassing(): boolean {
    return this.now !== undefined;
  }

  private between([least, most]: readonly [number, number]): number {
    return least + (most - least) * this.roll();
  }

  send(way: 1 | -1): void {
    this.now = { way, x: way > 0 ? -OUT_OF_SIGHT : this.wide + OUT_OF_SIGHT, y: 0.54 + 0.16 * this.roll(), blows: this.between(BLOWS) };
    this.due = this.between(NEXT_S);
  }

  step(seconds: number, calm: number): void {
    this.due -= seconds;
    if (this.due <= 0 && !this.now && calm < HELD_BACK) this.send(this.roll() < 0.5 ? -1 : 1);
    const { now } = this;
    if (!now) return;
    now.x += now.way * PACE * seconds;
    if (now.way > 0 ? now.x > this.wide + OUT_OF_SIGHT : now.x < -OUT_OF_SIGHT) this.now = undefined;
  }

  /** It rolls: forward through its middle, and back around it on both sides, so that it squeezes nothing. */
  at(x: number, y: number): Push {
    const { now } = this;
    if (!now) return NOTHING;
    const [dx, dy] = [(x - now.x) / REACH, (y - now.y) / REACH];
    const close = Math.exp(-dx * dx - dy * dy);
    if (close < 0.01) return NOTHING;
    const blows = now.way * now.blows * close;
    return { across: blows * (1 - 2 * dy * dy), down: blows * 2 * dx * dy, close };
  }
}
