import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import written from "../../../../content/stories.yaml?raw";
import { SCENES } from "../../src/scenes/index";
import { besidePicture } from "../../src/scenes/places";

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

describe("a lamp set out on a phone", () => {
  it.each(Object.keys(SCENES))("stays between the picture and the marks at %s", (master) => {
    for (const age of [0, 60, hour, 11 * hour]) {
      for (const place of [0, 0.5, 0.99]) {
        const [x] = SCENES[master]!.offered({ age, place }, true);
        expect(x).toBeGreaterThan(2.11);
        expect(x).toBeLessThan(2.29);
      }
    }
  });
});
