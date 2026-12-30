import type { Point } from "./air.ts";

const MOST = 12;
/** In seconds: how quickly a light comes, how long it burns, and how long it takes to go out. */
const [COMES, BURNS, GOES] = [0.35, 34, 8];

export interface Answer {
  at: Point;
  /** 0 to 1. */
  bright: number;
  /** Seconds since the call. */
  since: number;
}

/** Lights that answer in the mountains, each where someone called. */
export class Answers {
  private calls: { at: Point; when: number }[] = [];

  /** `now` is any clock in seconds, the same one that `at` is asked with. */
  call(at: Point, now: number): void {
    this.calls.push({ at, when: now });
    if (this.calls.length > MOST) this.calls.shift();
  }

  at(now: number): Answer[] {
    this.calls = this.calls.filter(({ when }) => now - when < BURNS + GOES);
    return this.calls.map(({ at, when }) => {
      const since = now - when;
      return { at, since, bright: Math.min(1, since / COMES, (BURNS + GOES - since) / GOES) };
    });
  }
}
