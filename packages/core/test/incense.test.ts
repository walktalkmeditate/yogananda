import { describe, expect, it } from "vitest";
import { breakAt, inWords, leftOf, lightAfter } from "../src/incense.ts";

const MINUTE = 60_000;

describe("a stick of incense", () => {
  it("burns for exactly as long as it was broken to", () => {
    const stick = { at: 1000, minutes: 20 };
    expect([0, 5, 19.5, 20, 45].map((passed) => leftOf(stick, 1000 + passed * MINUTE))).toEqual([20, 15, 0.5, 0, 0]);
  });
  it("is whole if the clock was set back since", () => {
    expect(leftOf({ at: 10 * MINUTE, minutes: 20 }, 0)).toBe(20);
  });
  it("breaks at every five minutes of its length", () => {
    expect([1, 0.34, 0.5, 0.09].map(breakAt)).toEqual([60, 20, 30, 5]);
  });
  it("is never longer than a whole one", () => {
    expect(breakAt(1.6)).toBe(60);
  });
  it("is gone when it is broken off at the foot", () => {
    expect([breakAt(0.03), breakAt(-0.5)]).toEqual([0, 0]);
  });
  it("tells its length in words", () => {
    expect([5, 25, 30, 60, 12.4].map(inWords)).toEqual(["five minutes", "twenty-five minutes", "thirty minutes", "an hour", "ten minutes"]);
  });
  it("still has a few minutes when it is nearly out", () => {
    expect(inWords(0.4)).toBe("a few minutes");
  });
});

describe("the light when it is out", () => {
  it("rises slowly, stays, and goes", () => {
    expect(lightAfter(0)).toBe(0);
    expect(lightAfter(3)).toBeLessThan(0.35);
    expect(lightAfter(12)).toBe(1);
    expect(lightAfter(40)).toBe(0);
  });
  it("doesn't come for a stick that is still burning", () => {
    expect(lightAfter(-5)).toBe(0);
  });
});
