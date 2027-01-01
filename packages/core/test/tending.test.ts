import { describe, expect, it } from "vitest";
import type { Point } from "../src/air.ts";
import { altarDay, DOWN_THE_LINE_S, downTheLine, fallen, giftNow } from "../src/tending.ts";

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

describe("a flower", () => {
  const gift = { day: "2026-12-29", before: "babaji" };
  it("stays through its day and is gone in the morning", () => {
    expect(giftNow(gift, new Date(2026, 11, 29, 23, 0))).toEqual(gift);
    expect(giftNow(gift, new Date(2026, 11, 30, 2, 0))).toEqual(gift);
    expect(giftNow(gift, new Date(2026, 11, 30, 6, 0))).toBeUndefined();
  });
  it("is whole by day, and drops its petals through the night", () => {
    expect(fallen(12)).toBe(0);
    expect(fallen(18)).toBe(0);
    expect(fallen(22)).toBeGreaterThan(0.1);
    expect(fallen(2)).toBeGreaterThan(fallen(22));
    expect(fallen(3.9)).toBeLessThan(1);
  });
  it("is a fresh one from the moment the altar's day begins", () => {
    expect([fallen(4), fallen(5.5)]).toEqual([0, 0]);
  });
});
