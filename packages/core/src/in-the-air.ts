import { noise, type Point } from "./air.ts";
import { ALONE, type Company, living, type Nature, spitsBetween } from "./flame.ts";

/** Anything that can say which way it blows at a point. */
export interface Blowing {
  at(x: number, y: number): Point;
}

const LONGEST_STEP_S = 1 / 60;
const clamp = (v: number, least: number, most: number) => Math.min(most, Math.max(least, v));

/** Pulls a value toward a target like a spring, and lets it swing past. */
class Spring {
  value: number;
  private pace = 0;
  private readonly stiffness: number;
  private readonly damping: number;

  constructor(value: number, stiffness: number, damping: number) {
    this.value = value;
    this.stiffness = stiffness;
    this.damping = damping;
  }

  step(target: number, seconds: number): void {
    for (let left = seconds; left > 0; left -= LONGEST_STEP_S) {
      const dt = Math.min(left, LONGEST_STEP_S);
      this.pace += (this.stiffness ** 2 * (target - this.value) - 2 * this.damping * this.stiffness * this.pace) * dt;
      this.value += this.pace * dt;
    }
  }
}

/** What is around a flame besides the air: how still it has become, 0 to 1, and the flames beside it. */
export interface Around {
  calm?: number;
  beside?: Company;
}

/** How long a flame is brighter after its ghee has spat, as a share each second. */
const POP_FADES = 9;

/** An oil lamp's flame. It leans, swings back, and can be blown low, but it never goes out. With a nature of its own it lives even in still air. */
export class Flame {
  private readonly tilt = new Spring(0, 11, 0.24);
  private readonly tall = new Spring(1, 9, 0.42);
  /** How much of a flare is left, from 1 down to 0. */
  private flaring = 0;
  private time: number;
  private drawn = 0;
  private tremble = 0;
  private popped = 0;
  /** A wisp that has come loose from its tip, on its way from 0 to 1. At 0 there is none. */
  wisp = 0;
  /** Whether its ghee has just spat a spark. */
  spits = false;

  private readonly nature: Nature | undefined;

  /** `burned` is for how many seconds it has burned already. */
  constructor(nature?: Nature, burned = 0) {
    this.nature = nature;
    this.time = burned;
    if (nature) this.tall.value = nature.tall;
  }

  get lean(): number {
    return this.tilt.value;
  }
  /** How it leans without what the flames beside it do. */
  get sway(): number {
    return this.tilt.value - this.drawn;
  }
  /** How much light it gives, about 1. */
  get glow(): number {
    return (0.45 + 0.55 * this.height) * (1 + this.tremble) * (1 + 0.3 * this.popped);
  }
  get height(): number {
    return clamp(this.tall.value, 0.2, 1.8);
  }
  /** It leaps up, and settles over a few seconds. */
  flare(): void {
    this.flaring = 1;
  }
  step([across, down]: Point, seconds: number, { calm = 0, beside = ALONE }: Around = {}): void {
    const { nature } = this;
    const before = this.time;
    this.time += seconds;
    const own = nature ? living(nature, this.time, calm) : undefined;
    this.spits = nature !== undefined && calm < 0.9 && spitsBetween(nature, before, this.time);
    this.popped = this.spits ? 1 : this.popped * Math.exp(-seconds * POP_FADES);
    [this.wisp, this.tremble] = [own?.wisp ?? 0, own?.tremble ?? 0];

    this.drawn += (beside.drawn - this.drawn) * (1 - Math.exp(-seconds * 6));
    const sway = (own?.sway ?? 0) * (1 - beside.together) + beside.sway * beside.together;
    this.tilt.step(clamp(across * 2.4, -1.5, 1.5) + sway + beside.drawn, seconds);
    const gust = Math.abs(across) + Math.max(0, down);
    this.flaring *= Math.exp(-seconds * 0.9);
    const stands = (nature?.tall ?? 1) * (1 + (own?.stretch ?? 0) + 0.12 * this.popped);
    this.tall.step(Math.max(0.24, 1 / (1 + 0.85 * gust * gust)) * stands * (1 + 0.62 * this.flaring), seconds);
  }
}

/** A lamp hung on a long chain. The air pushes it, and it swings like the pendulum it is. */
export class Hanging {
  private readonly tilt = new Spring(0, 3.2, 0.055);

  /** How far it hangs from straight down, in radians. */
  get swing(): number {
    return this.tilt.value;
  }
  step(across: number, seconds: number): void {
    this.tilt.step(clamp(across * 0.1, -0.075, 0.075), seconds);
  }
}

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
}

const PUFF_EVERY_S = 1 / 34;
const SMOKE_LASTS_S = 5.6;
const SMOKE_RISES = 0.17;

/**
 * Incense: a thread of puffs, each carried by the air where it is. It leaves the tip smooth and starts to curl
 * by itself about a second later, as real smoke does.
 */
export class Smoke {
  readonly points: Puff[] = [];
  private waited = 0;
  private time = 0;
  private readonly restless: number;

  constructor(restless = 1) {
    this.restless = restless;
  }

  /** Without a tip nothing burns, and only what is already in the air goes on. */
  step(air: Blowing, tip: Point | undefined, seconds: number): void {
    this.time += seconds;
    for (const puff of this.points) {
      puff.age += seconds;
      const loose = clamp((puff.age - 0.7) / 2.2, 0, 1) * this.restless;
      const [across, down] = air.at(puff.x, puff.y);
      const curl = (noise(puff.y * 9 + this.time * 0.5, this.time * 0.22 + this.restless * 7) - 0.5) * 0.34 * loose;
      const roll = (noise(puff.x * 11 + 40, puff.y * 8 + this.time * 0.6) - 0.5) * 0.12 * loose;
      const rise = SMOKE_RISES * (0.5 + 0.5 * Math.exp(-puff.age * 0.7));
      const follow = 1 - Math.exp(-seconds / 0.085);
      puff.vx += (across + curl - puff.vx) * follow;
      puff.vy += (down + roll - rise - puff.vy) * follow;
      puff.x += puff.vx * seconds;
      puff.y += puff.vy * seconds;
    }
    while (this.points[0] && this.points[0].age > SMOKE_LASTS_S) this.points.shift();
    if (!tip) return;
    for (this.waited += seconds; this.waited >= PUFF_EVERY_S; this.waited -= PUFF_EVERY_S) {
      const late = this.waited - PUFF_EVERY_S;
      this.points.push({ x: tip[0], y: tip[1] - SMOKE_RISES * late, vx: 0, vy: -SMOKE_RISES, age: late });
    }
  }

  /** How dense the thread is at a point, 0 to about 1. The same smoke stretched over more air is thinner. */
  thickness(i: number): number {
    const [before, here, after] = [this.points[i - 1], this.points[i]!, this.points[i + 1]];
    const reach = (a: Puff, b: Puff) => Math.hypot(a.x - b.x, a.y - b.y);
    const long = before && after ? (reach(before, here) + reach(here, after)) / 2 : before ? reach(before, here) : after ? reach(here, after) : 0;
    const packed = Math.min(1.25, (SMOKE_RISES * PUFF_EVERY_S) / Math.max(long, 1e-5));
    return packed * clamp(here.age / 0.12, 0, 1) * (1 - here.age / SMOKE_LASTS_S) ** 1.2;
  }
}

/** Numbers from 0 to 1 that come out the same way every time. */
function dice(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

export interface Flake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 0 far off and light, 1 close and heavy. */
  near: number;
  phase: number;
}

/** Snow. A light flake goes wherever the air goes, and a heavy one takes its time. */
export class Flakes {
  readonly all: Flake[];
  private time = 0;
  private readonly wide: number;

  constructor(count: number, wide: number, seed: number) {
    this.wide = wide;
    const roll = dice(seed);
    this.all = Array.from({ length: count }, () => {
      const near = roll() ** 1.7;
      return { x: roll() * wide, y: roll(), vx: 0, vy: 0.04 + 0.075 * near, near, phase: roll() * 100 };
    });
  }

  step(air: Blowing, seconds: number): void {
    this.time += seconds;
    const over = 0.04;
    for (const flake of this.all) {
      const [across, down] = air.at(flake.x, flake.y);
      const flutter = 0.028 * Math.sin(this.time * (1.1 + (flake.phase % 1.7)) + flake.phase);
      const follow = 1 - Math.exp(-seconds / (0.07 + 0.55 * flake.near));
      const share = 0.55 + 0.45 * flake.near;
      flake.vx += (across * share + flutter - flake.vx) * follow;
      flake.vy += (down * share + 0.04 + 0.075 * flake.near - flake.vy) * follow;
      flake.x += flake.vx * seconds;
      flake.y += flake.vy * seconds;
      if (flake.y > 1 + over) flake.y = -over;
      else if (flake.y < -over) flake.y = 1 + over;
      if (flake.x > this.wide + over) flake.x = -over;
      else if (flake.x < -over) flake.x = this.wide + over;
    }
  }
}

export interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  lasts: number;
}

/** Sparks off a wood fire. */
export class Embers {
  all: Ember[] = [];
  private due = 0;
  private readonly roll: () => number;

  constructor(seed: number) {
    this.roll = dice(seed);
  }

  /** A lamp's ghee spits: one spark, or two. */
  spit([x, y]: Point): void {
    const { roll } = this;
    for (let i = roll() < 0.35 ? 2 : 1; i > 0; i -= 1) this.all.push({ x, y, vx: (roll() - 0.5) * 0.34, vy: -0.2 - 0.16 * roll(), age: 0, lasts: 0.5 + 0.7 * roll() });
  }

  /** Without a fire, those that are in the air burn out. */
  step(air: Blowing, fire: Point | undefined, seconds: number): void {
    const { roll } = this;
    for (const ember of this.all) {
      ember.age += seconds;
      const [across, down] = air.at(ember.x, ember.y);
      const follow = 1 - Math.exp(-seconds / 0.16);
      const wander = (noise(ember.y * 24, ember.lasts * 50 + ember.age * 1.4) - 0.5) * 0.3;
      ember.vx += (across + wander - ember.vx) * follow;
      ember.vy += (down - 0.13 * (1 - 0.7 * (ember.age / ember.lasts)) - ember.vy) * follow;
      ember.x += ember.vx * seconds;
      ember.y += ember.vy * seconds;
    }
    this.all = this.all.filter((ember) => ember.age < ember.lasts);
    this.due -= seconds;
    if (fire && this.due <= 0) {
      this.due = 0.1 + roll() ** 2 * 1.1;
      const pop = roll() < 0.12 ? 5 : 1;
      for (let i = 0; i < pop; i += 1) {
        this.all.push({ x: fire[0] + (roll() - 0.5) * 0.03, y: fire[1], vx: (roll() - 0.5) * 0.25, vy: -0.12 - 0.22 * roll(), age: 0, lasts: 0.9 + 2.1 * roll() });
      }
    }
  }
}

const SPRING_HOME = 5.5;
const TENSION = 620;
const ROPE_DRAG = 2.4;
const CATCHES = 7;
const FURTHEST = 0.06;

/**
 * A garland. It keeps the shape it was hung in, and each flower tugs on the next, so a push runs along it as a
 * wave. `held` names the points that are tied to the frame.
 */
export class Rope {
  private readonly moved: Float32Array;
  private readonly pace: Float32Array;
  private readonly tied: Set<number>;
  private readonly home: readonly Point[];

  constructor(home: readonly Point[], held: readonly number[]) {
    this.home = home;
    this.moved = new Float32Array(home.length * 2);
    this.pace = new Float32Array(home.length * 2);
    this.tied = new Set(held);
  }

  at(i: number): Point {
    const [x, y] = this.home[i]!;
    return [x + this.moved[i * 2]!, y + this.moved[i * 2 + 1]!];
  }

  speed(i: number): number {
    return Math.hypot(this.pace[i * 2]!, this.pace[i * 2 + 1]!);
  }

  step(air: Blowing, seconds: number): void {
    const { moved, pace, home, tied } = this;
    const last = home.length - 1;
    for (let left = Math.min(seconds, 0.1); left > 1e-6; left -= LONGEST_STEP_S) {
      const dt = Math.min(left, LONGEST_STEP_S);
      for (let i = 0; i <= last; i += 1) {
        if (tied.has(i)) continue;
        const [x, y] = this.at(i);
        const wind = air.at(x, y);
        for (const axis of [0, 1] as const) {
          const here = i * 2 + axis;
          const pull = (moved[(i ? i - 1 : i) * 2 + axis]! + moved[(i < last ? i + 1 : i) * 2 + axis]! - 2 * moved[here]!) * TENSION;
          const blown = Math.abs(wind[axis]) > 0.12 ? wind[axis] * CATCHES : wind[axis] * CATCHES * 0.25;
          pace[here]! += (pull - SPRING_HOME ** 2 * moved[here]! - ROPE_DRAG * pace[here]! + blown) * dt;
        }
      }
      for (let i = 0; i < moved.length; i += 1) moved[i] = clamp(moved[i]! + pace[i]! * dt, -FURTHEST, FURTHEST);
    }
  }
}

export interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  spin: number;
  age: number;
  /** How far onto the ledge it comes to rest, 0 to 1. */
  depth: number;
}

const PETAL_LASTS_S = 45;
const PETALS_AT_MOST = 40;

/** Petals shaken loose. They tumble down, rest on the ledge, and in a while are gone. */
export class Petals {
  all: Petal[] = [];

  shed([x, y]: Point, [vx, vy]: Point): void {
    const turn = (x * 977 + y * 331 + this.all.length) % 6.28;
    this.all.push({ x, y, vx, vy, turn, spin: 3 + (turn % 3), age: 0, depth: (turn * 13) % 1 });
    if (this.all.length > PETALS_AT_MOST) this.all.shift();
  }

  step(air: Blowing, ledge: number, seconds: number): void {
    for (const petal of this.all) {
      petal.age += seconds;
      const floor = ledge + petal.depth * 0.02;
      const [across, down] = air.at(petal.x, petal.y);
      if (petal.y >= floor - 1e-4) {
        const slide = Math.abs(across) > 0.35 ? across * 0.4 : 0;
        petal.vx += (slide - petal.vx) * (1 - Math.exp(-seconds * 6));
        petal.vy = 0;
        petal.y = floor;
        petal.spin = petal.vx * 8;
      } else {
        const follow = 1 - Math.exp(-seconds / 0.2);
        petal.vx += (across + 0.09 * Math.sin(petal.turn) - petal.vx) * follow;
        petal.vy += (down * 0.7 + 0.1 + 0.07 * Math.abs(Math.cos(petal.turn)) - petal.vy) * follow;
      }
      petal.turn += petal.spin * seconds;
      petal.x += petal.vx * seconds;
      petal.y = Math.min(floor, petal.y + petal.vy * seconds);
    }
    this.all = this.all.filter(({ age }) => age < PETAL_LASTS_S);
  }

  /** How solid a petal still looks. */
  static fade({ age }: Petal): number {
    return clamp((PETAL_LASTS_S - age) / 6, 0, 1);
  }
}
