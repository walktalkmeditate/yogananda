import { describe, expect, it } from "vitest";
import { boatAt, scale } from "../../src/scenes/benares-motion";

const leftEdge = (aspect: number) => 2.4 - aspect / scale(aspect);

describe("the boat", () => {
  it("only turns around out of sight", () => {
    for (let time = 1; time < 1000; time += 1) {
      const [, , , before = 0] = boatAt(time - 1);
      const [x = 0, , size = 0, after = 0] = boatAt(time);
      if (before !== after) expect(x + size / 2 < 0.2 || x - size / 2 > 2.4).toBe(true);
    }
  });
});

describe("the view", () => {
  it.each([0.46, 1.6, 2.02, 2.4, 3.6])("never runs past the drawn city at shape %f", (aspect) => {
    expect(leftEdge(aspect)).toBeGreaterThanOrEqual(0.19);
  });
});
