import { describe, expect, it } from "vitest";
import { dayOf, fullMoonsOf, hourOf, HUB, nearestArc, partOfDay, reachOf, turnedAt, turnedFor, yearsOf } from "../src/sky.ts";

const MINUTE = 60_000;
const DAY = 86_400_000;
const utc = (...at: [number, number, number, number?, number?]) => Date.UTC(...at);
const sat = (at: number, minutes = 40, ahead = 0) => ({ at, minutes, ahead });

describe("the clock where somebody sat", () => {
  it("is the one on their wall, wherever they are now", () => {
    expect(hourOf(sat(utc(2027, 0, 1, 23), 40, 330))).toBe(4.5);
    expect(dayOf(sat(utc(2027, 0, 1, 23), 40, 330))).toBe(dayOf(sat(utc(2027, 0, 2, 12))));
  });
  it("has a name for each part of the day", () => {
    expect([2, 6, 10, 14, 19, 23].map(partOfDay)).toEqual(["In the night", "Early in the morning", "In the morning", "In the afternoon", "In the evening", "Late in the evening"]);
  });
});

describe("how the sky turned", () => {
  it("goes round once in a day, and a little further", () => {
    expect(turnedFor(24 * 60) - 1).toBeCloseTo(1 / 365.2422, 6);
  });
  it("turns ten degrees while someone sits for forty minutes", () => {
    expect(turnedFor(40) * 360).toBeCloseTo(10.03, 1);
  });
  it("is one degree further on at the same hour of the next day", () => {
    const at = utc(2027, 0, 1, 6);
    const further = (turnedAt(sat(at + DAY)) - turnedAt(sat(at)) + 1) % 1;
    expect(further * 360).toBeCloseTo(0.986, 2);
  });
  it("has come all the way round after a year", () => {
    const at = utc(2027, 0, 1, 6);
    const further = (turnedAt(sat(at + 365.2422 * DAY)) - turnedAt(sat(at)) - 0.2422 + 2) % 1;
    expect(Math.min(further, 1 - further)).toBeLessThan(0.001);
  });
});

describe("a year of sittings", () => {
  const first = utc(2027, 2, 5, 6);
  it("begins on the day of the first, and not in January", () => {
    const years = yearsOf([sat(first), sat(first + 300 * DAY), sat(first + 366 * DAY)], first + 400 * DAY, 0);
    expect(years.map(({ sats }) => sats.length)).toEqual([2, 1]);
    expect(years.map(({ from }) => from)).toEqual([dayOf(sat(first)), dayOf(sat(first)) + 366]);
  });
  it("has as many days as have gone by in it", () => {
    expect(yearsOf([sat(first)], first + 9 * DAY, 0)[0]!.days).toBe(10);
    expect(yearsOf([sat(first)], first + 800 * DAY, 0)[0]!.days).toBe(366);
  });
  it("is there even when nobody sat in it", () => {
    expect(yearsOf([sat(first), sat(first + 900 * DAY)], first + 901 * DAY, 0).map(({ sats }) => sats.length)).toEqual([1, 0, 1]);
  });
  it("isn't there before the first sitting", () => {
    expect(yearsOf([], first, 0)).toEqual([]);
  });
  it("goes on to the last sitting, if the clock here is behind it", () => {
    expect(yearsOf([sat(first), sat(first + 3 * DAY)], first + DAY, 0)[0]!.days).toBe(4);
  });
});

describe("how far out a day lies", () => {
  it("is further for every day, and never beyond the edge", () => {
    const far = Array.from({ length: 365 }, (_, day) => reachOf(day, 365));
    expect(far.every((one, i) => i === 0 || one > far[i - 1]!)).toBe(true);
    expect(far[0]).toBeGreaterThan(HUB);
    expect(far.at(-1)).toBeLessThan(1);
  });
  it("leaves the first days near the middle, and not at the edge", () => {
    expect(reachOf(0, 1)).toBeLessThan(HUB + 0.05);
    expect(reachOf(44, 45)).toBeGreaterThan(0.95);
  });
});

describe("the full moons of a year", () => {
  it("finds the days they came on", () => {
    const from = dayOf(sat(utc(2027, 0, 1)));
    const days = fullMoonsOf(from, 90).map((day) => new Date((from + day) * DAY).toISOString().slice(0, 10));
    expect(days).toEqual(["2027-01-22", "2027-02-20", "2027-03-22"]);
  });
});

describe("the sitting under a finger", () => {
  const first = utc(2027, 0, 1, 6);
  const year = yearsOf([sat(first), sat(first + 10 * DAY), sat(first + 20 * DAY)], first + 60 * DAY, 0)[0]!;
  const at = (day: number, along: number) => ({ out: reachOf(day, year.days), turn: turnedAt(year.sats[day / 10]!) + turnedFor(40) * along });
  it("is the one it lies on", () => {
    const { out, turn } = at(10, 0.5);
    expect(nearestArc(year, out, turn % 1, 0.02)).toBe(year.sats[1]);
  });
  it("is the nearest, a little beside it", () => {
    const { out, turn } = at(20, 1);
    expect(nearestArc(year, out + 0.01, (turn + 0.002) % 1, 0.03)).toBe(year.sats[2]);
  });
  it("is none, where the sky is dark", () => {
    const { out, turn } = at(10, 0.5);
    expect(nearestArc(year, out, (turn + 0.5) % 1, 0.02)).toBeUndefined();
  });
  it("finds one that lies across the place where a turn begins", () => {
    const over = sat(first + (1 - turnedAt(sat(first)) - 0.01) * DAY);
    const only = yearsOf([over], first + 60 * DAY, 0)[0]!;
    expect(nearestArc(only, reachOf(0, only.days), 0.005, 0.02)).toBe(over);
  });
});
