import { describe, expect, it } from "vitest";
import { BREATH_S, breath, pageTurn, wonder } from "../src/living.ts";

describe("the breath that everything on an altar shares", () => {
  it("is out and in again after one breath", () => expect(breath(3 + BREATH_S)).toBeCloseTo(breath(3)));
  it("goes all the way in and all the way out", () => {
    const seen = Array.from({ length: 200 }, (_, i) => breath((i / 200) * BREATH_S));
    expect([Math.min(...seen), Math.max(...seen)].map((one) => Math.round(one * 100) / 100)).toEqual([0, 1]);
  });
});

describe("a page that turns by itself", () => {
  const seen = Array.from({ length: 6000 }, (_, i) => pageTurn(i / 100));
  it("lies still most of the time", () => expect(seen.filter((one) => one === 0).length).toBeGreaterThan(seen.length * 0.8));
  it("goes all the way over", () => expect(Math.max(...seen)).toBeGreaterThan(0.99));
});

describe("a wonder on an altar", () => {
  it("hasn't begun before the touch", () => expect(wonder(undefined)).toEqual({ full: 0, after: 0 }));
  it("is whole a few seconds later", () => expect(wonder(5).full).toBe(1));
  it("gives way to what comes after it", () => expect(wonder(16)).toEqual({ full: 0, after: 1 }));
  it("is over in the end", () => expect(wonder(60)).toEqual({ full: 0, after: 0 }));
});
