import { carriedFlame } from "@yogananda/core";
import { describe, expect, it } from "vitest";
import { passage } from "../../src/altar/passage";

describe("the way from one altar to the next", () => {
  it("runs from 0 to 1 as the next altar comes to the top", () => {
    expect(passage(1000, 1000, 1800, 5000)).toBe(0);
    expect(passage(1400, 1000, 1800, 5000)).toBe(0.5);
    expect(passage(1800, 1000, 1800, 5000)).toBe(1);
  });
  it("lights the last lamp even when a phone can't scroll all the way to it", () => {
    const [bar, short] = [81, 664];
    const last = 4 * short;
    const furthest = last - bar;
    expect(carriedFlame(passage(furthest, last - short, last, furthest)).arrives).toBe(true);
  });
});
