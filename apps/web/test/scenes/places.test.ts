import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import written from "../../../../content/stories.yaml?raw";
import { SCENES } from "../../src/scenes/index";
import { inTheOpen, placeGlints } from "../../src/scenes/places";

const stories = parse(written) as { master: string; at: string }[];

describe("the stories in a scene", () => {
  const inTheScene = stories.filter(({ at }) => at !== "picture" && at !== "lamp");
  it.each(inTheScene)("$master has a place for $at", ({ master, at }) => {
    expect(Object.keys(SCENES[master]!.spots(0))).toContain(at);
  });
});

describe("a story's glint", () => {
  const picture = { left: 35, top: 260, right: 257, bottom: 560 };
  const width = 393;

  it("stays where it is when nothing covers it", () => {
    expect(inTheOpen({ x: 300, y: 340 }, [picture], width)).toEqual({ x: 300, y: 340 });
  });
  it("comes out from behind the picture on the nearest side", () => {
    expect(inTheOpen({ x: 230, y: 400 }, [picture], width)).toEqual({ x: 283, y: 400 });
    expect(inTheOpen({ x: 80, y: 400 }, [picture], width)).toEqual({ x: 14, y: 400 });
    expect(inTheOpen({ x: 150, y: 270 }, [picture], width)).toEqual({ x: 150, y: 234 });
  });
  it("comes in from beyond the edge of the view", () => {
    expect(inTheOpen({ x: -90, y: 200 }, [picture], width)).toEqual({ x: 14, y: 200 });
  });
  it("keeps clear of the marks down the right side", () => {
    expect(inTheOpen({ x: 380, y: 200 }, [picture], width)).toEqual({ x: 327, y: 200 });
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
    expect(placed).toEqual([{ x: 283, y: 270 }, { x: 327, y: 268 }]);
  });
  it("stack at the edge when there is no room beside", () => {
    expect(gap(placeGlints([{ x: -60, y: 300 }, { x: -20, y: 310 }], [picture], width))).toBeGreaterThanOrEqual(44);
  });
  it("stay put when they are already apart", () => {
    const at = [{ x: 260, y: 100 }, { x: 310, y: 300 }];
    expect(placeGlints(at, [picture], width)).toEqual(at);
  });
});
