import { describe, expect, it } from "vitest";
import { Shy } from "../src/shy.ts";

const STEP = 1 / 60;
const visitor = () => new Shy({ waits: 8, comes: 2, goes: 1 });
const still = (shy: Shy, from: number, to: number) => {
  for (let t = from; t < to; t += STEP) shy.step(t, STEP);
};
const moving = (shy: Shy, seconds: number) => {
  for (let t = 0; t < seconds; t += STEP) shy.step(0, STEP);
};

describe("something shy", () => {
  it("doesn't come while the visitor has only just stopped", () => {
    const shy = visitor();
    still(shy, 0, 7.9);
    expect(shy.here).toBe(0);
  });
  it("comes when they stay still", () => {
    const shy = visitor();
    still(shy, 0, 11);
    expect(shy.here).toBe(1);
  });
  it("slips away when they move, and doesn't simply vanish", () => {
    const shy = visitor();
    still(shy, 0, 11);
    moving(shy, 0.5);
    expect(shy.here).toBeCloseTo(0.5, 1);
    moving(shy, 0.7);
    expect(shy.here).toBe(0);
  });
  it("starts over the next time", () => {
    const shy = visitor();
    still(shy, 0, 20);
    moving(shy, 2);
    still(shy, 0, 9);
    expect(shy.since).toBeCloseTo(1, 1);
  });
});
