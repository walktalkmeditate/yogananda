import { describe, expect, it } from "vitest";
import { placeNames, type Wants } from "../../src/map/names.ts";

const window = { left: 0, top: 0, wide: 400, high: 300 };
const name = (x: number, y: number, matters = 1): Wants => ({ x, y, wide: 80, high: 20, matters });

describe("the names beside the lamps", () => {
  it("stand on the right, where there is room", () => {
    expect(placeNames([name(100, 100)], window, [])).toEqual(["right"]);
  });
  it("stand on the left at the window's right edge", () => {
    expect(placeNames([name(370, 100)], window, [])).toEqual(["left"]);
  });
  it("make way for the one that matters more", () => {
    const [calcutta, serampore] = placeNames([name(200, 100, 1), name(200, 88, 5)], window, []);
    expect(serampore).toBe("right");
    expect(calcutta).toBe("left");
  });
  it("aren't there at all when there is no room beside any side of their lamp", () => {
    const crowd = [name(200, 100, 9), name(205, 104, 8), name(196, 108, 7), name(203, 96, 6), name(199, 103, 1)];
    expect(placeNames(crowd, window, []).filter((side) => side === undefined).length).toBeGreaterThan(0);
  });
  it("keep off the words on the sea", () => {
    expect(placeNames([name(100, 100)], window, [{ left: 105, top: 60, wide: 200, high: 80 }])).toEqual(["left"]);
  });
  it("stay on their side while the view moves, though the first choice is free again", () => {
    expect(placeNames([name(200, 100)], window, [], ["left"])).toEqual(["left"]);
  });
  it("stand over a lamp that is just over the edge of the earth", () => {
    expect(placeNames([{ ...name(200, 100), over: true }], window, [])).toEqual(["over"]);
  });
});
