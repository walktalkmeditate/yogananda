import { Air, type Blowing, Flame, natureOf, type Near, type Point } from "@yogananda/core";

const LONGEST_PAUSE_S = 0.1;
const AN_HOUR_S = 3600;
/** A flame that has burned for some while, so that nothing happens to it at the same moment of every visit. */
export const aFlame = (seed: number, wisps?: number): Flame => new Flame(natureOf(seed, wisps), Math.random() * AN_HOUR_S);

/** How much of the page's own movement the air feels when it is scrolled, and how much when the phone is moved. */
const [SCROLL_DRAFT, CARRY_DRAFT, MOST_DRAFT] = [0.16, 0.05, 0.05];

interface Move {
  from: Point;
  to: Point;
  seconds: number;
}

/** The hand or pointer, in window pixels, and how fast it moves in window heights a second. */
export interface Hand {
  x: number;
  y: number;
  pace: number;
  at: number;
}

const atMost = (draft: number): number => Math.max(-MOST_DRAFT, Math.min(MOST_DRAFT, draft));

/** The air in the window, shared by everything on the page, and the hand that moves it. */
class Room {
  /** One window height, the unit the air is measured in. */
  high = innerHeight;
  /** The window the air was made for. A phone's address bar coming and going doesn't make it anew. */
  private airHigh = innerHeight;
  hand: Hand | undefined;
  /** The least time between two pictures, in milliseconds. An altar that stands for hours draws less often. */
  rest = 0;
  /** How still it has become around someone who sits still, 0 to 1. At 1 everything has gathered, and flames stand upright and nearly motionless. */
  calm = 0;
  /** The altar's own lamps that burn, and the flame in a visitor's hand, for each to feel the others. In window heights. */
  lamps: Near[] = [];
  held: Near | undefined;
  /** While the view has gone somewhere: where a point of the page would be if it hadn't. */
  lens: ((x: number, y: number) => Point) | undefined;
  private wide = innerWidth;
  private air = new Air(innerWidth / innerHeight);
  private moves: Move[] = [];
  private breathedAt = 0;
  private scrolledTo = scrollY;
  private carried = { x: 0, y: 0 };

  constructor() {
    const follow = (x: number, y: number, now: number) => {
      const before = this.hand;
      const seconds = before ? (now - before.at) / 1000 : 0;
      let pace = 0;
      if (before && seconds > 0 && seconds < LONGEST_PAUSE_S) {
        const move: Move = { from: this.point(before.x, before.y), to: this.point(x, y), seconds };
        pace = Math.hypot(move.to[0] - move.from[0], move.to[1] - move.from[1]) / seconds;
        if (now - this.breathedAt < LONGEST_PAUSE_S * 1000) this.moves.push(move);
      }
      this.hand = { x, y, pace, at: now };
    };
    addEventListener("pointermove", (event) => event.pointerType !== "touch" && follow(event.clientX, event.clientY, event.timeStamp), { passive: true });
    addEventListener("touchstart", () => (this.hand = undefined), { passive: true });
    addEventListener("touchmove", (event) => follow(event.touches[0]!.clientX, event.touches[0]!.clientY, event.timeStamp), { passive: true });
    addEventListener("resize", () => {
      this.high = innerHeight;
      if (innerWidth === this.wide && Math.abs(innerHeight - this.airHigh) < this.airHigh * 0.2) return;
      this.airHigh = innerHeight;
      this.wide = innerWidth;
      this.air = new Air(innerWidth / innerHeight);
    });
  }

  /** Whether enough time has passed since the last picture to draw another. */
  isDue(now: number, last: number): boolean {
    return now - last >= this.rest;
  }

  private point(x: number, y: number): Point {
    return this.lens?.(x, y) ?? [x / this.high, y / this.high];
  }

  /** Moves the air on to this moment. Every altar asks for this, and the first one each frame does it. */
  breathe(now: number): void {
    if (now === this.breathedAt) return;
    const seconds = Math.min(LONGEST_PAUSE_S, (now - this.breathedAt) / 1000);
    this.breathedAt = now;
    for (const { from, to, seconds: took } of this.moves) this.air.stir(from, to, took);
    this.moves = [];
    const scrolled = (scrollY - this.scrolledTo) / this.high;
    this.scrolledTo = scrollY;
    if (scrolled) this.air.push(0, atMost(-scrolled * SCROLL_DRAFT));
    const { x, y } = this.carried;
    if (x || y) this.air.push(atMost(-x * CARRY_DRAFT), atMost(y * CARRY_DRAFT));
    this.carried = { x: 0, y: 0 };
    this.air.calm = this.calm;
    const steps = Math.max(1, Math.min(3, Math.round(seconds * 60)));
    for (let i = 0; i < steps; i += 1) this.air.step(seconds / steps);
  }

  /** The phone is pushed somewhere, across and up, in meters a second and second again. Its air stays behind, and so the flames lean. */
  carry({ x, y }: { x: number; y: number }, seconds: number): void {
    this.carried.x += x * seconds;
    this.carried.y += y * seconds;
  }

  /** The air as felt by something drawn from a corner that sits at this place in the window. */
  from(left: number, top: number): Blowing {
    return { at: (x, y) => this.air.at(x + left / this.high, y + top / this.high) };
  }

  warm(x: number, y: number, strength: number, seconds: number): void {
    this.air.warm(x / this.high, y / this.high, strength, seconds);
  }

  get grid(): { columns: number; rows: number; picture: Uint8Array } {
    return { columns: this.air.columns, rows: this.air.rows, picture: this.air.picture() };
  }
}

export const room = new Room();
