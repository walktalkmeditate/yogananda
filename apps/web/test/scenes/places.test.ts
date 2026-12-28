import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import written from "../../../../content/stories.yaml?raw";
import { SCENES } from "../../src/scenes/index";
import { besidePicture, placeGlints } from "../../src/scenes/places";

const stories = parse(written) as { master: string; at: string }[];
const hour = 3600;

describe("the stories in a scene", () => {
  it.each(stories.filter(({ at }) => at !== "picture"))("$master has a place for $at", ({ master, at }) => {
    expect(Object.keys(SCENES[master]!.spots(0))).toContain(at);
  });
});

describe("a story's glint", () => {
  const picture = { left: 35, top: 260, right: 257, bottom: 560 };
  const width = 393;

  it("stays where it is when nothing covers it", () => {
    expect(besidePicture({ x: 300, y: 340 }, picture, width)).toEqual({ x: 300, y: 340 });
  });
  it("comes out from behind the picture on the nearest side", () => {
    expect(besidePicture({ x: 230, y: 400 }, picture, width)).toEqual({ x: 283, y: 400 });
    expect(besidePicture({ x: 80, y: 400 }, picture, width)).toEqual({ x: 14, y: 400 });
    expect(besidePicture({ x: 150, y: 270 }, picture, width)).toEqual({ x: 150, y: 234 });
  });
  it("comes in from beyond the edge of the view", () => {
    expect(besidePicture({ x: -90, y: 200 }, picture, width)).toEqual({ x: 14, y: 200 });
  });
  it("keeps clear of the marks down the right side", () => {
    expect(besidePicture({ x: 380, y: 200 }, picture, width)).toEqual({ x: 327, y: 200 });
  });
});

describe("two glints", () => {
  const picture = { left: 35, top: 190, right: 235, bottom: 420 };
  const width = 393;
  const gap = ([a, b]: { x: number; y: number }[]) => Math.max(Math.abs(a!.x - b!.x), Math.abs(a!.y - b!.y));

  it("move no further than they must to leave room for a finger", () => {
    const placed = placeGlints([{ x: 300, y: 270 }, { x: 343, y: 268 }], picture, width);
    expect(placed).toEqual([{ x: 283, y: 270 }, { x: 327, y: 268 }]);
  });
  it("stack at the edge when there is no room beside", () => {
    expect(gap(placeGlints([{ x: -60, y: 300 }, { x: -20, y: 310 }], picture, width))).toBeGreaterThanOrEqual(44);
  });
  it("stay put when they are already apart", () => {
    const at = [{ x: 260, y: 100 }, { x: 310, y: 300 }];
    expect(placeGlints(at, picture, width)).toEqual(at);
  });
});

describe("a lamp set out on a phone", () => {
  const alone = Object.keys(SCENES).filter((id) => id !== "altar");
  it.each(alone)("stays between the picture and the marks at %s", (master) => {
    for (const age of [0, 60, hour, 11 * hour]) {
      for (const place of [0, 0.5, 0.99]) {
        const [x] = SCENES[master]!.offered({ age, place }, { portrait: true, ledge: 0.4, lamps: [] });
        expect(x).toBeGreaterThan(2.11);
        expect(x).toBeLessThan(2.29);
      }
    }
  });
});

describe("a lamp set out on the altar of five", () => {
  it.each([
    ["a laptop", [0.41, 0.8, 1.21, 1.62, 2.0]],
    ["a wide window", [0.58, 0.86, 1.2, 1.54, 1.82]],
    ["a phone, where two lamps stand on the ledge", [0.42, 1.98]],
  ])("stands on the ledge between the lamps of %s", (_, lamps) => {
    for (let place = 0; place < 1; place += 0.05) {
      const [x, y] = SCENES["altar"]!.offered({ age: 60, place }, { portrait: false, ledge: 0.4, lamps });
      const near = Math.min(...lamps.map((lamp) => Math.abs(lamp - x)));
      expect(near).toBeGreaterThan(0.08);
      expect(x).toBeGreaterThan(lamps[0]!);
      expect(x).toBeLessThan(lamps.at(-1)!);
      expect(y).toBeLessThan(0.4);
    }
  });
});
