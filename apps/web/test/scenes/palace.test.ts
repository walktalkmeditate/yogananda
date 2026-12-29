import { describe, expect, it } from "vitest";
import { himalaya, palaceNow } from "../../src/scenes/himalaya";
import { viewOf } from "../../src/scenes/view";
import { WINDOWS } from "./windows";

const laptop = viewOf(himalaya, WINDOWS["a laptop"]!["babaji"]!);
const here = (age: number) => palaceNow(age, laptop)[3];

describe("the golden palace", () => {
  it("isn't there until a lamp is set, stands a while, and is gone", () => {
    expect([here(0), here(8), here(30), here(Infinity)]).toEqual([0, 1, 0, 0]);
  });
  it.each(Object.entries(WINDOWS))("has room to stand in %s", (_, layouts) => {
    const view = viewOf(himalaya, layouts["babaji"]!);
    const [x, , width] = palaceNow(8, view);
    expect(width).toBeGreaterThanOrEqual(0.2);
    expect(x + width / 2).toBeLessThan(1.83);
  });
});
