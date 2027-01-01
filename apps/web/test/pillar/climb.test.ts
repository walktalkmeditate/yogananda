import { describe, expect, it } from "vitest";
import { angleOf, chapterAt, chapterNear, climb, heightOf } from "../../src/pillar/climb.ts";

describe("the chapter whose turn it is", () => {
  const rows = [100, 200, 320, 400];
  it("is the one at the reading line, and in between on the way to the next", () => {
    expect([100, 150, 200, 380].map((line) => chapterAt(rows, line))).toEqual([1, 1.5, 2, 3.75]);
  });
  it("is the first above them all, and the last below", () => {
    expect([-50, 900].map((line) => chapterAt(rows, line))).toEqual([1, 4]);
  });
});

describe("the lamps of the pillar", () => {
  it("stand one above the other, from the first chapter at its foot to the last at its top", () => {
    const heights = Array.from({ length: 48 }, (_, i) => heightOf(i + 1));
    heights.slice(1).forEach((one, i) => expect(one).toBeGreaterThan(heights[i]!));
  });
  it("go around it, so that none hides the next", () => {
    for (let one = 1; one < 48; one++) expect(Math.cos(angleOf(one + 1) - angleOf(one))).toBeLessThan(0.8);
  });
  it("are found by how high a hand touches the pillar", () => {
    expect([heightOf(1) - 1, heightOf(7) + 0.02, heightOf(48) + 3].map(chapterNear)).toEqual([1, 7, 48]);
  });
});

describe("the light that climbs", () => {
  const after = (from: number, to: number, seconds: number): number => {
    let at = from;
    for (let t = 0; t < seconds; t += 1 / 60) at = climb(at, to, 1 / 60);
    return at;
  };
  it("comes to the chapter it is called to", () => {
    expect(after(1, 4, 2.5)).toBeCloseTo(4, 1);
    expect(after(30, 12, 4)).toBeCloseTo(12, 1);
  });
  it("doesn't race through the whole book at once", () => {
    expect(after(1, 48, 0.5)).toBeLessThan(16);
  });
  it("gets there however few pictures there are in a second", () => {
    expect(climb(1, 2, 5)).toBeCloseTo(2, 1);
  });
});
