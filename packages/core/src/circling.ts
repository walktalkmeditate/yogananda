import type { Point } from "./air.ts";

/** How far a hand goes, in window heights, before its direction is worth reading. */
const STRIDE = 0.025;
/** A sharper turn than this is a hand going back the way it came, not going around. */
const SHARPEST = 2;
const FULL = 2 * Math.PI;

/** Follows a hand that circles a flame before an altar, and counts the circles, whichever way they go. */
export class Circling {
  rounds = 0;
  private from: Point | undefined;
  private heading: number | undefined;
  private turned = 0;
  /** The furthest it has turned each way since the last circle closed. */
  private least = 0;
  private most = 0;

  /** Moves the hand on, in window heights. True at the moment a circle closes. */
  move(to: Point): boolean {
    this.from ??= to;
    const [across, down] = [to[0] - this.from[0], to[1] - this.from[1]];
    if (Math.hypot(across, down) < STRIDE) return false;
    const heading = Math.atan2(down, across);
    const turn = this.heading === undefined ? 0 : Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading));
    this.from = to;
    this.heading = heading;
    if (Math.abs(turn) > SHARPEST) this.turned = this.least = this.most = 0;
    else this.turned += turn;
    this.least = Math.min(this.least, this.turned);
    this.most = Math.max(this.most, this.turned);
    if (this.most - this.least < FULL) return false;
    this.least = this.most = this.turned;
    this.rounds += 1;
    return true;
  }
}
