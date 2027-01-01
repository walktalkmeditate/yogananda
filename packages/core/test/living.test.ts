import { describe, expect, it } from "vitest";
import { BREATH_S, breath, pageTurn, STILL_TURNS_S, wonder, wonderLasts } from "../src/living.ts";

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
  it("lasts until nothing of it is left", () => {
    expect(wonder(wonderLasts(false)).full).toBe(0);
    expect(wonder(wonderLasts(true))).toEqual({ full: 0, after: 0 });
  });
  it("lasts longer when something comes after it", () => expect(wonderLasts(true)).toBeGreaterThan(wonderLasts(false)));
});

describe("a wonder where nothing may move", () => {
  const seen = Array.from({ length: 400 }, (_, i) => wonder(i / 10, true));
  it("is never seen halfway", () => expect(seen.flatMap(({ full, after }) => [full, after]).every((one) => one === 0 || one === 1)).toBe(true));
  it("is whole at once", () => expect(wonder(0, true)).toEqual({ full: 1, after: 0 }));
  it("changes only at the turns that a still page is drawn again for", () => {
    const states = [0, ...STILL_TURNS_S].map((from) => wonder(from + 0.01, true));
    expect(states).toEqual([{ full: 1, after: 0 }, { full: 0, after: 1 }, { full: 0, after: 0 }]);
  });
});
