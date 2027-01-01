import { Wafts } from "./wafts.ts";

export type Point = [x: number, y: number];

const ROWS = 36;
/** Enough columns for a window more than five times as wide as it is tall. */
const WIDEST = 200;
const LONGEST_STEP_S = 1 / 30;
const FASTEST = 3;
/** How far a hand reaches into the air around it, and how firmly it drags it along. */
const REACH = 0.075;
const GRIP = 24;
const DRAG = 0.6;
/** How quickly the air settles back into its own breeze. */
const SETTLING = 0.8;
const BREEZE = 0.085;
const EDDY = 1.8;
const DRIFT = 0.3;
const WARMTH_REACH = 0.05;
const PRESSURE_PASSES = 18;
/** How much sooner the air goes along with a waft than with its own breeze. */
const TAKEN = 3.2;

const hash = (x: number, y: number): number => {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Smooth noise from 0 to 1. */
export function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [u, v] = [ease(x - i), ease(y - j)];
  const top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u;
  const bottom = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u;
  return top + (bottom - top) * v;
}

/**
 * The air in the window: one thin sheet of it that flows, swirls and settles. Everything that burns, falls or
 * hangs asks it which way it is blowing just there. Lengths are in window heights, x runs right and y runs down.
 *
 * It is Jos Stam's "stable fluids" on a coarse grid: each step carries the air along by its own motion, and then
 * removes whatever would squeeze it, which is what makes it curl around a passing hand.
 */
export class Air {
  readonly rows = ROWS;
  readonly columns: number;
  /** How far its own breeze has died down, 0 to 1. */
  calm = 0;
  private readonly breeze: number;
  private time = 0;
  private across: Float32Array;
  private down: Float32Array;
  private nextAcross: Float32Array;
  private nextDown: Float32Array;
  private readonly pressure: Float32Array;
  private readonly squeeze: Float32Array;
  private readonly eddies: Float32Array;
  private readonly bytes: Uint8Array;
  private readonly wafts: Wafts;

  /** `roll` gives numbers from 0 to 1. Air without a breeze has no wafts either, unless they are sent. */
  constructor(aspect: number, { breeze = 1, roll = Math.random } = {}) {
    this.columns = Math.min(WIDEST, Math.max(14, Math.round(aspect * ROWS)));
    this.breeze = breeze;
    const cells = this.columns * ROWS;
    this.across = new Float32Array(cells);
    this.down = new Float32Array(cells);
    this.nextAcross = new Float32Array(cells);
    this.nextDown = new Float32Array(cells);
    this.pressure = new Float32Array(cells);
    this.squeeze = new Float32Array(cells);
    this.eddies = new Float32Array((this.columns + 1) * (ROWS + 1));
    this.bytes = new Uint8Array(cells * 4);
    this.wafts = new Wafts(this.columns / ROWS, roll);
  }

  /** A hand moves from one point to another. Only the air near its path is dragged along. */
  stir(from: Point, to: Point, seconds: number): void {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const pace = Math.hypot(dx, dy) / Math.max(seconds, 1e-3);
    if (!pace) return;
    const kept = (Math.min(1, (FASTEST * 1.5) / pace) * DRAG) / Math.max(seconds, 1e-3);
    this.near(from, to, REACH, (cell, closeness) => {
      const held = 1 - Math.exp(-closeness * GRIP * Math.max(seconds, 1 / 120));
      this.across[cell]! += (dx * kept - this.across[cell]!) * held;
      this.down[cell]! += (dy * kept - this.down[cell]!) * held;
    });
  }

  /** A flame heats the air over it, and warm air rises. */
  warm(x: number, y: number, strength: number, seconds: number): void {
    this.near([x, y], [x, y], WARMTH_REACH, (cell, closeness) => {
      this.down[cell]! -= closeness * strength * seconds * 0.55;
    });
  }

  /** Moves all of it at once, as when the page is scrolled past. */
  push(x: number, y: number): void {
    for (let cell = 0; cell < this.across.length; cell += 1) {
      this.across[cell]! += x;
      this.down[cell]! += y;
    }
  }

  /** Sends a breath of air across, from the left or from the right. */
  waft(way: 1 | -1): void {
    this.wafts.send(way);
  }

  step(seconds: number): void {
    const dt = Math.min(seconds, LONGEST_STEP_S);
    this.time += dt;
    if (this.breeze || this.wafts.isPassing) this.wafts.step(dt, this.calm);
    this.blow(dt);
    this.carry(dt);
    this.unsqueeze();
  }

  /** Which way the air moves at a point, in window heights a second. */
  at(x: number, y: number): Point {
    return [this.sample(this.across, x * ROWS - 0.5, y * ROWS - 0.5), this.sample(this.down, x * ROWS - 0.5, y * ROWS - 0.5)];
  }

  /**
   * The whole sheet as a picture, one pixel a cell: across in red, down in green. Values are square roots,
   * so that faint movements survive being stored in a byte.
   */
  picture(): Uint8Array {
    const byte = (v: number) => Math.round(127.5 + 127.5 * Math.sign(v) * Math.sqrt(Math.min(1, Math.abs(v) / FASTEST)));
    for (let cell = 0; cell < this.across.length; cell += 1) {
      this.bytes[cell * 4] = byte(this.across[cell]!);
      this.bytes[cell * 4 + 1] = byte(this.down[cell]!);
      this.bytes[cell * 4 + 3] = 255;
    }
    return this.bytes;
  }

  private near(from: Point, to: Point, reach: number, each: (cell: number, closeness: number) => void): void {
    const far = reach * 2.6;
    const range = (a: number, b: number, most: number): [number, number] => [
      Math.max(0, Math.floor((Math.min(a, b) - far) * ROWS)),
      Math.min(most - 1, Math.ceil((Math.max(a, b) + far) * ROWS)),
    ];
    const [left, right] = range(from[0], to[0], this.columns);
    const [top, bottom] = range(from[1], to[1], ROWS);
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const long = dx * dx + dy * dy;
    for (let j = top; j <= bottom; j += 1) {
      for (let i = left; i <= right; i += 1) {
        const [x, y] = [(i + 0.5) / ROWS, (j + 0.5) / ROWS];
        const along = long ? Math.min(1, Math.max(0, ((x - from[0]) * dx + (y - from[1]) * dy) / long)) : 0;
        const away = (x - from[0] - dx * along) ** 2 + (y - from[1] - dy * along) ** 2;
        each(j * this.columns + i, Math.exp(-away / (reach * reach)));
      }
    }
  }

  /** Its own slow breeze: eddies that travel across the window, so they reach one lamp before the next. */
  private blow(dt: number): void {
    const wide = this.columns + 1;
    if (this.breeze) {
      for (let j = 0; j <= ROWS; j += 1) {
        for (let i = 0; i < wide; i += 1) {
          const [x, y] = [(i / ROWS) * EDDY - this.time * DRIFT, (j / ROWS) * EDDY];
          this.eddies[j * wide + i] = noise(x, y + this.time * 0.05) + 0.5 * noise(x * 2.3 + 9, y * 2.3 - this.time * 0.09);
        }
      }
    }
    const settles = 1 - Math.exp(-SETTLING * dt);
    const isWafting = this.wafts.isPassing;
    const breeze = this.breeze * (1 - 0.95 * this.calm);
    const turn = (breeze * BREEZE * ROWS) / EDDY;
    for (let j = 0; j < ROWS; j += 1) {
      for (let i = 0; i < this.columns; i += 1) {
        const cell = j * this.columns + i;
        const corner = j * wide + i;
        const [a, b, c, d] = [this.eddies[corner]!, this.eddies[corner + 1]!, this.eddies[corner + wide]!, this.eddies[corner + wide + 1]!];
        const x = turn * ((c + d - a - b) / 2) + breeze * BREEZE * 0.25;
        const y = -turn * ((b + d - a - c) / 2);
        if (!isWafting) {
          this.across[cell]! += (x - this.across[cell]!) * settles;
          this.down[cell]! += (y - this.down[cell]!) * settles;
          continue;
        }
        const push = this.wafts.at((i + 0.5) / ROWS, (j + 0.5) / ROWS);
        const settle = 1 - Math.exp(-(SETTLING + TAKEN * push.close) * dt);
        this.across[cell]! += (x + push.across - this.across[cell]!) * settle;
        this.down[cell]! += (y + push.down - this.down[cell]!) * settle;
      }
    }
  }

  private carry(dt: number): void {
    const reach = dt * ROWS;
    const hold = (v: number) => Math.min(FASTEST, Math.max(-FASTEST, v));
    for (let j = 0; j < ROWS; j += 1) {
      for (let i = 0; i < this.columns; i += 1) {
        const cell = j * this.columns + i;
        const x = i - this.across[cell]! * reach;
        const y = j - this.down[cell]! * reach;
        this.nextAcross[cell] = hold(this.sample(this.across, x, y));
        this.nextDown[cell] = hold(this.sample(this.down, x, y));
      }
    }
    [this.across, this.nextAcross] = [this.nextAcross, this.across];
    [this.down, this.nextDown] = [this.nextDown, this.down];
  }

  /** Air can't be squeezed: what flows into a place must flow out of it. The window's edges are open. */
  private unsqueeze(): void {
    const { columns, pressure, squeeze, across, down } = this;
    const inside = (field: Float32Array, i: number, j: number) =>
      field[Math.min(ROWS - 1, Math.max(0, j)) * columns + Math.min(columns - 1, Math.max(0, i))]!;
    const around = (i: number, j: number) => (i < 0 || j < 0 || i >= columns || j >= ROWS ? 0 : pressure[j * columns + i]!);
    for (let j = 0; j < ROWS; j += 1) {
      for (let i = 0; i < columns; i += 1) {
        squeeze[j * columns + i] = 0.5 * (inside(across, i + 1, j) - inside(across, i - 1, j) + inside(down, i, j + 1) - inside(down, i, j - 1));
      }
    }
    for (let pass = 0; pass < PRESSURE_PASSES; pass += 1) {
      for (let j = 0; j < ROWS; j += 1) {
        for (let i = 0; i < columns; i += 1) {
          const cell = j * columns + i;
          const sum = around(i - 1, j) + around(i + 1, j) + around(i, j - 1) + around(i, j + 1);
          pressure[cell]! += 1.5 * ((sum - squeeze[cell]!) / 4 - pressure[cell]!);
        }
      }
    }
    for (let j = 0; j < ROWS; j += 1) {
      for (let i = 0; i < columns; i += 1) {
        const cell = j * columns + i;
        across[cell]! -= 0.5 * (around(i + 1, j) - around(i - 1, j));
        down[cell]! -= 0.5 * (around(i, j + 1) - around(i, j - 1));
      }
    }
  }

  private sample(field: Float32Array, x: number, y: number): number {
    const i = Math.min(this.columns - 1, Math.max(0, x));
    const j = Math.min(ROWS - 1, Math.max(0, y));
    const [left, top] = [Math.floor(i), Math.floor(j)];
    const [right, bottom] = [Math.min(this.columns - 1, left + 1), Math.min(ROWS - 1, top + 1)];
    const [u, v] = [i - left, j - top];
    const [a, b] = [field[top * this.columns + left]!, field[top * this.columns + right]!];
    const [c, d] = [field[bottom * this.columns + left]!, field[bottom * this.columns + right]!];
    return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
  }
}
