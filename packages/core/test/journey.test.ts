import { describe, expect, it } from "vitest";
import { burning, directionTo, type Stop, stopOf } from "../src/journey.ts";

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

describe("where a chapter happens", () => {
  it("is the first place that has it", () => {
    const stops = [stop("gorakhpur", [1, 25]), stop("lahore", [1, 2]), stop("bareilly", [2])];
    expect([1, 2, 40].map((chapter) => stopOf(stops, chapter)?.id)).toEqual(["gorakhpur", "lahore", undefined]);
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
