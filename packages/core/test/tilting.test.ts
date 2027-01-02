import { describe, expect, it } from "vitest";
import { Tilting } from "../src/tilting.ts";

const STEP = 1 / 60;
/** Turns the phone at this pace, in radians a second, for so long. */
function turn(tilting: Tilting, across: number, up: number, seconds: number): void {
  for (let t = 0; t < seconds; t += STEP) tilting.turned({ across, up }, STEP);
}

describe("where somebody looks from, who turns the phone in their hand", () => {
  it("is to the left of it, when its right side goes away from them", () => {
    const tilting = new Tilting();
    turn(tilting, 0.5, 0, 0.4);
    expect(tilting.eye.x).toBeLessThan(-0.1);
    expect(tilting.eye.y).toBeCloseTo(0);
  });
  it("is above it, when its top comes toward them", () => {
    const tilting = new Tilting();
    turn(tilting, 0, 0.5, 0.4);
    expect(tilting.eye.y).toBeGreaterThan(0.1);
  });
  it("is in front of it again a while after they have found another way to hold it", () => {
    const tilting = new Tilting();
    turn(tilting, 0.8, 0.4, 0.5);
    turn(tilting, 0, 0, 30);
    expect(Math.hypot(tilting.eye.x, tilting.eye.y)).toBeLessThan(0.005);
  });
  it("never leaves the room, however far they turn it", () => {
    const tilting = new Tilting();
    turn(tilting, 6, -6, 2);
    expect(Math.abs(tilting.eye.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(tilting.eye.y)).toBeLessThanOrEqual(1);
  });
  it("doesn't tremble with the hand", () => {
    const tilting = new Tilting();
    let most = 0;
    for (let i = 0; i < 300; i += 1) {
      tilting.turned({ across: 0.25 * Math.sin(i * 1.05), up: 0 }, STEP);
      most = Math.max(most, Math.abs(tilting.eye.x));
    }
    expect(most).toBeLessThan(0.02);
  });
});
