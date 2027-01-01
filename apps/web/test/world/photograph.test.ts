import { describe, expect, it } from "vitest";
import { along, besidePicture, Placed } from "../../src/world/land/photograph.ts";
import { seenFrom } from "../../src/world/window-camera.ts";

const EYE = { x: 0, y: 0.1, far: 1.5 };
const placed = new Placed({ eye: EYE.y, far: EYE.far, horizon: 600, scale: 1000, column: 700, at: 0.2 });

describe("a photograph set out in space", () => {
  it.each([3, 40])("looks as it was taken, whatever is %d away", (away) => {
    const { x, y } = seenFrom(placed.at(900, 750, away), EYE);
    expect(x).toBeCloseTo(0.4);
    expect(y).toBeCloseTo(-0.05);
  });
  it("puts what stands on the water where the water is", () => {
    expect(placed.at(300, 800, placed.onLevel(800, -0.6)).y).toBeCloseTo(-0.6);
  });
  it("knows which part of it is under a point of the window", () => {
    const { column, row } = placed.under(0.4, -0.05);
    expect(column).toBeCloseTo(900);
    expect(row).toBeCloseTo(750);
  });
  it.each([1.33, 1.76, 2.4])("reaches from behind the frame to the far side of a window %d as wide as it is high", (wide) => {
    const reaches = 1400 / besidePicture(1400, wide);
    expect(reaches).toBeGreaterThan(0.94 * wide - 0.32);
  });
});

describe("a line across a photograph", () => {
  const shore = along([[100, 800], [200, 900]]);
  it("runs straight from point to point", () => expect(shore(150)).toBe(850));
  it("goes on level before its first point", () => expect(shore(0)).toBe(800));
  it("goes on level after its last", () => expect(shore(500)).toBe(900));
});
