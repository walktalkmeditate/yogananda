import { describe, expect, it } from "vitest";
import type { Point } from "../src/air.ts";
import { altarDay, DOWN_THE_LINE_S, downTheLine } from "../src/tending.ts";

describe("the altar's day", () => {
  it("begins before dawn, so a late night still belongs to the evening before", () => {
    expect(altarDay(new Date(2026, 11, 30, 3, 59))).toBe("2026-12-29");
    expect(altarDay(new Date(2026, 11, 30, 4, 0))).toBe("2026-12-30");
  });
});

describe("the flame going down the line", () => {
  const stops: Point[] = [[500, 300], [300, 300], [100, 300], [700, 300], [900, 300]];
  const legs = stops.length - 1;
  it("starts at the first lamp and ends at the last", () => {
    expect(downTheLine(stops, 0)).toMatchObject({ at: [500, 300], reached: 0 });
    expect(downTheLine(stops, DOWN_THE_LINE_S * legs)).toMatchObject({ at: [900, 300], reached: 4 });
  });
  it("reaches the lamps in their order", () => {
    const reached = Array.from({ length: 200 }, (_, i) => downTheLine(stops, (DOWN_THE_LINE_S * legs * i) / 199).reached);
    expect(reached).toEqual([...reached].sort((a, b) => a - b));
    expect(new Set(reached)).toEqual(new Set([0, 1, 2, 3, 4]));
  });
  it("rises on its way from one to the next", () => {
    const [, y] = downTheLine(stops, DOWN_THE_LINE_S * 0.42).at;
    expect(y).toBeLessThan(290);
  });
});
