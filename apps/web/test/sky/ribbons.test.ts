import { AWAY_DAYS, type PrasadName, reachOf, type Sat, type SkyYear, turnedAt } from "@yogananda/core";
import { describe, expect, it } from "vitest";
import { darkOf, jewelsOf, ribbonsOf } from "../../src/sky/ribbons.ts";

const DAY = 86_400_000;
const FROM = 20_000;
const sat = (day: number, more: Partial<Sat> = {}): Sat => ({ at: (FROM + day) * DAY + 6 * 3_600_000, minutes: 40, ahead: 0, ...more });
const year = (sats: Sat[], days = 365): SkyYear => ({ from: FROM, days, sats });
/** The points of one sitting's own arc. */
const arcOf = ({ at, how }: ReturnType<typeof ribbonsOf>, nth: number): number[][] =>
  Array.from({ length: at.length / 4 }, (_, i) => i).filter((i) => how[i * 4 + 1] === nth && how[i * 4 + 2]! > 0).map((i) => [...at.slice(i * 4, i * 4 + 4)]);

describe("a year as ribbons", () => {
  const ribbons = ribbonsOf(year([sat(0), sat(200)]), new Set([sat(200).at]));

  it("has an arc for each sitting, on the circle of its day, from when it began", () => {
    const arc = arcOf(ribbons, 1);
    expect(arc.every(([out]) => Math.abs(out! - reachOf(200, 365)) < 1e-6)).toBe(true);
    expect(arc[0]![1]).toBeCloseTo(turnedAt(sat(200)) * 2 * Math.PI, 4);
  });
  it("marks those that are new", () => {
    const kinds = new Set(Array.from(ribbons.how).filter((_, i) => i % 4 === 2));
    expect([...kinds].sort()).toEqual([0, 1, 2]);
  });
  it("only points at what is there", () => {
    expect(Math.max(...ribbons.index)).toBe(ribbons.at.length / 4 - 1);
  });
  it("stays within what a phone can draw, for somebody who sits four times a day", () => {
    const often = ribbonsOf(year(Array.from({ length: 1460 }, (_, i) => sat(i / 4))));
    expect(often.at.length / 4).toBeLessThan(400_000);
  });
});

describe("the lights of a year", () => {
  const brought = new Map<number, PrasadName>([[sat(5).at, "grain"]]);
  it("has one where something came back", () => {
    expect(jewelsOf(year([sat(0), sat(5)]), brought).at).toHaveLength(4);
  });
  it("has a star for each time something was written, joined to the next if it is near", () => {
    const [near, far] = [jewelsOf(year([sat(0, { words: "a" }), sat(3, { words: "b" })]), new Map()), jewelsOf(year([sat(0, { words: "a" }), sat(360, { words: "b", at: sat(360).at + 12 * 3_600_000 })]), new Map())];
    expect(near.at.length / 4).toBeGreaterThan(10);
    expect(far.at.length / 4).toBe(2);
  });
});

describe("the dark that somebody left", () => {
  it("lies between the last time before and the first time after", () => {
    const dark = darkOf(year([sat(10), sat(10 + AWAY_DAYS), sat(60)]))!;
    expect(dark).toBeGreaterThan(reachOf(10, 365));
    expect(dark).toBeLessThan(reachOf(10 + AWAY_DAYS, 365));
  });
  it("isn't there for somebody who was never away for long, or hasn't come back", () => {
    expect(darkOf(year([sat(0), sat(AWAY_DAYS - 1)]))).toBeUndefined();
    expect(darkOf(year([sat(0)]))).toBeUndefined();
  });
});
