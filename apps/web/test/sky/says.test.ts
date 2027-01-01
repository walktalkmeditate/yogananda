import { describe, expect, it } from "vitest";
import { isBright, SAYS, saidAt } from "../../src/sky/says.ts";
import { ROUND } from "../../src/sky/worlds.ts";

describe("what the book says on the way", () => {
  it("is each sentence in its place, and in the same one a round later", () => {
    SAYS.forEach(({ from, to }, i) => {
      const middle = (Math.log(from) + Math.log(to)) / 2;
      expect(saidAt(middle)).toBe(i);
      expect(saidAt(middle + ROUND)).toBe(i);
    });
  });
  it("is nothing in between, so that one has gone before the next comes", () => {
    expect(saidAt(Math.log(60))).toBeUndefined();
  });
  it("is of the year already within its star, at the end of the round", () => {
    expect(saidAt(ROUND - 0.5)).toBe(0);
  });
});

it("is darker behind the words only near a year", () => {
  expect([0.9, 2.3, 5, 8, ROUND - 0.5].map(isBright)).toEqual([true, false, false, false, true]);
});
