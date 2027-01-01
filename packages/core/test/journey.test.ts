import { describe, expect, it } from "vitest";
import { burning, directionTo, legsOf, type Stop } from "../src/journey.ts";

const stop = (id: string, chapters: number[]): Stop => ({ id, name: id, chapters, says: "" });
const benares = stop("benares", [3, 10, 31, 32, 35]);

describe("a lamp on the map", () => {
  it("is dark until a chapter of its place is finished", () => {
    expect(burning(benares, new Set([4, 5]))).toBe(0);
  });
  it("burns brighter with each of them", () => {
    expect([[3], [3, 10], [3, 10, 31, 32, 35]].map((finished) => burning(benares, new Set(finished)))).toEqual([0.2, 0.4, 1]);
  });
});

describe("the way the book goes", () => {
  const way = { 1: ["gorakhpur", "lahore"], 2: ["lahore", "bareilly"], 3: ["benares"], 4: ["benares"] };
  const legs = legsOf(way);
  it("leads from place to place in the order of its chapters", () => {
    expect(legs.map(({ from, to }) => [from, to])).toEqual([["gorakhpur", "lahore"], ["lahore", "bareilly"], ["bareilly", "benares"]]);
  });
  it("is known to whoever has finished the chapters at both ends of it", () => {
    const known = (...finished: number[]) => legs.filter(({ needs }) => needs.every((one) => finished.includes(one))).map(({ to }) => to);
    expect([known(1), known(1, 2), known(1, 3), known(1, 2, 3)]).toEqual([["lahore"], ["lahore", "bareilly"], ["lahore"], ["lahore", "bareilly", "benares"]]);
  });
});

describe("the way from India to a place beyond the snows", () => {
  const wardha: [number, number] = [20.75, 78.6];
  it("is straight up to the north, and to the right is east", () => {
    expect([[60, 78.6], [20.75, 100], [0, 78.6]].map(([lat, lon]) => Math.round(directionTo(wardha, [lat!, lon!])))).toEqual([0, 86, 180]);
  });
  it("goes over the top of the world to America: Boston lies a little to the left of north, and California to the right", () => {
    const [konnersreuth, boston, santaRosa] = [[50, 12.23], [42.36, -71.06], [38.44, -122.71]].map(([lat, lon]) => directionTo(wardha, [lat!, lon!]));
    expect(konnersreuth).toBeLessThan(boston!);
    expect(boston).toBeLessThan(0);
    expect(santaRosa).toBeGreaterThan(0);
  });
});
