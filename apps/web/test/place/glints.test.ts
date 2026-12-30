import { describe, expect, it } from "vitest";
import { inTheOpen, placeGlints } from "../../src/place/glints";

describe("a story's glint", () => {
  const picture = { left: 35, top: 260, right: 257, bottom: 560 };
  const width = 393;

  it("stays where it is when nothing covers it", () => {
    expect(inTheOpen({ x: 300, y: 340 }, [picture], width)).toEqual({ x: 300, y: 340 });
  });
  it("comes out from behind the picture on the nearest side", () => {
    expect(inTheOpen({ x: 230, y: 400 }, [picture], width)).toEqual({ x: 283, y: 400 });
    expect(inTheOpen({ x: 190, y: 400 }, [{ ...picture, left: 150, right: 380 }], width)).toEqual({ x: 124, y: 400 });
    expect(inTheOpen({ x: 150, y: 270 }, [picture], width)).toEqual({ x: 150, y: 234 });
  });
  it("goes over the picture where there is no room for a finger beside it", () => {
    expect(inTheOpen({ x: 80, y: 400 }, [picture], width)).toEqual({ x: 80, y: 234 });
  });
  it("comes in from beyond the edge of the view", () => {
    expect(inTheOpen({ x: -90, y: 200 }, [picture], width)).toEqual({ x: 24, y: 200 });
  });
  it("comes in from the right edge as far as a finger needs", () => {
    expect(inTheOpen({ x: 390, y: 200 }, [picture], width)).toEqual({ x: 369, y: 200 });
  });
});

describe("a glint near the altar's own lamp", () => {
  const picture = { left: 32, top: 77, right: 205, bottom: 297 };
  const lamp = { left: 217, top: 192, right: 262, bottom: 256 };
  it("comes out from under it, so a finger opens the story and doesn't take the flame", () => {
    const { x, y } = inTheOpen({ x: 249, y: 215 }, [picture, lamp], 360);
    expect(x > lamp.left - 10 && x < lamp.right + 10 && y > lamp.top - 10 && y < lamp.bottom + 10).toBe(false);
  });
});

describe("two glints", () => {
  const picture = { left: 35, top: 190, right: 235, bottom: 420 };
  const width = 393;
  const gap = ([a, b]: { x: number; y: number }[]) => Math.max(Math.abs(a!.x - b!.x), Math.abs(a!.y - b!.y));

  it("move no further than they must to leave room for a finger", () => {
    const placed = placeGlints([{ x: 300, y: 270 }, { x: 343, y: 268 }], [picture], width);
    expect(placed).toEqual([{ x: 299, y: 270 }, { x: 343, y: 268 }]);
  });
  it("stack at the edge when there is no room beside", () => {
    expect(gap(placeGlints([{ x: -60, y: 300 }, { x: -20, y: 310 }], [picture], width))).toBeGreaterThanOrEqual(44);
  });
  it("stay put when they are already apart", () => {
    const at = [{ x: 260, y: 100 }, { x: 310, y: 300 }];
    expect(placeGlints(at, [picture], width)).toEqual(at);
  });
});
