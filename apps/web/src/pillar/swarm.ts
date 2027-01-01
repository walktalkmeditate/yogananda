/** Two numbers that spread points evenly over a square, however many there are. */
const [EVENLY_X, EVENLY_Y] = [0.7548776662466927, 0.5698402909980532];
/** How many places are tried for each point at most, in a drawing with little ink. */
const TRIES = 80;

export interface Inked {
  /** x and y of each, from -1 to 1, with up being up. */
  points: Float32Array;
  /** How much of the drawing is ink, from 0 to 1. */
  share: number;
}
/** Points spread evenly over a drawing's ink. `isInk` is asked from 0 to 1, from the top left. */
export function pointsIn(isInk: (x: number, y: number) => boolean, many: number): Inked {
  const points = new Float32Array(many * 2);
  let [found, tried] = [0, 0];
  for (; found < many && tried < many * TRIES; tried++) {
    const [x, y] = [(0.5 + tried * EVENLY_X) % 1, (0.5 + tried * EVENLY_Y) % 1];
    if (!isInk(x, y)) continue;
    points.set([x * 2 - 1, 1 - y * 2], found * 2);
    found += 1;
  }
  for (let i = found; found && i < many; i++) points.set(points.subarray((i % found) * 2, (i % found) * 2 + 2), i * 2);
  return { points, share: tried ? found / tried : 0 };
}

interface Spot {
  x: number;
  y: number;
}
/** How strongly the slowest and the quickest spark are drawn to their place. */
const [SLOWEST, QUICKEST] = [22, 90];
/** How far from their lamp loose sparks go around it. */
const [NEAR, WIDE] = [0.06, 0.42];
/** They come and go in a curve, and not straight. */
const SWIRLS = 2.6;
/** A spark that moves less than this has arrived. */
const STIRS = 0.004;
const OUT_OF_SIGHT = 99;

/** Sparks around a lamp, which gather into a shape and can be let go again. */
export class Swarm {
  /** x and y of each. The shape they gather into reaches from -1 to 1. */
  readonly at: Float32Array;
  private readonly speed: Float32Array;
  private shape: Float32Array | undefined;
  private isPlaced = false;
  /** All of them have gathered, and there is nothing more to work out until they are called again. */
  isAtRest = false;

  constructor(private readonly many: number) {
    this.at = new Float32Array(many * 2);
    this.speed = new Float32Array(many * 2);
  }

  gather(points: Float32Array): void {
    this.shape = points;
    this.swirl();
  }
  loosen(): void {
    if (this.shape) this.swirl();
    this.shape = undefined;
  }
  private swirl(): void {
    this.isAtRest = false;
    for (let i = 0; i < this.many; i++) {
      const turn = i * 2.399963;
      this.speed[i * 2]! += Math.cos(turn) * SWIRLS;
      this.speed[i * 2 + 1]! += Math.sin(turn) * SWIRLS;
    }
  }

  /** Every spark is where it belongs, at once. Without a shape, none is to be seen. */
  settle(): void {
    if (this.shape) this.at.set(this.shape);
    else this.at.fill(OUT_OF_SIGHT);
    this.speed.fill(0);
    this.isPlaced = true;
    this.isAtRest = true;
  }

  step(seconds: number, time: number, lamp: Spot): void {
    const { at, speed, shape } = this;
    let stirs = 0;
    for (let i = 0; i < this.many; i++) {
      const [x, y, own] = [i * 2, i * 2 + 1, (i * 0.618034) % 1];
      let [toX, toY] = [shape?.[x] ?? 0, shape?.[y] ?? 0];
      if (!shape) {
        const [turn, out] = [i * 2.399963 + time * (0.7 + 1.6 * own), NEAR + (WIDE - NEAR) * own * own];
        toX = lamp.x + Math.cos(turn) * out;
        toY = lamp.y + Math.sin(turn) * out;
      }
      if (!this.isPlaced) {
        at[x] = lamp.x;
        at[y] = lamp.y;
      }
      const pull = SLOWEST + (QUICKEST - SLOWEST) * ((i * 0.754878) % 1);
      const holds = 1.7 * Math.sqrt(pull);
      speed[x]! += (pull * (toX - at[x]!) - holds * speed[x]!) * seconds;
      speed[y]! += (pull * (toY - at[y]!) - holds * speed[y]!) * seconds;
      at[x]! += speed[x]! * seconds;
      at[y]! += speed[y]! * seconds;
      stirs = Math.max(stirs, Math.abs(speed[x]!), Math.abs(speed[y]!), Math.abs(toX - at[x]!), Math.abs(toY - at[y]!));
    }
    this.isPlaced = true;
    this.isAtRest = Boolean(shape) && stirs < STIRS;
  }
}
