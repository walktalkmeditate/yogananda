import { describe, expect, it } from "vitest";
import { apart, type Box } from "../../src/place/apart.ts";

const WINDOW = { wide: 400, high: 200 };
const box = (left: number, top: number, wide = 60, high = 20): Box => ({ left, top, right: left + wide, bottom: top + high });
const moved = ({ left, top, right, bottom }: Box, { x, y }: { x: number; y: number }): Box => ({ left: left + x, top: top + y, right: right + x, bottom: bottom + y });
const over = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

/** Where the names end up. */
const laid = (names: Box[], stays: Box[] = []): Box[] => apart(names, stays, WINDOW).map((by, i) => moved(names[i]!, by));

describe("the names on an altar", () => {
  it("stay where they are if there is room for each", () => {
    expect(apart([box(10, 50), box(100, 50)], [], WINDOW)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }]);
  });
  it("move apart when they lie over each other", () => {
    const [a, b] = laid([box(100, 50), box(140, 50)]);
    expect(over(a!, b!)).toBe(false);
  });
  it("leave the first one where it is", () => {
    expect(apart([box(100, 50), box(140, 50)], [], WINDOW)[0]).toEqual({ x: 0, y: 0 });
  });
  it("go the shortest way", () => {
    expect(laid([box(100, 50), box(104, 64)])[1]!.left).toBe(104);
  });
  it("come back into the window", () => {
    const [name] = laid([box(-20, 190)]);
    expect(name).toEqual(box(2, 178));
  });
  it("make room for what can't move", () => {
    const button = box(340, 0, 60, 44);
    expect(over(laid([box(330, 20)], [button])[0]!, button)).toBe(false);
  });
  it("find room in a whole crowd", () => {
    const crowd = laid(Array.from({ length: 8 }, (_, i) => box(100 + i * 22, 90)));
    expect(crowd.flatMap((a, i) => crowd.slice(i + 1).filter((b) => over(a, b)))).toEqual([]);
  });
});
