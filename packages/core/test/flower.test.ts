import { describe, expect, it } from "vitest";
import { fallen, type FlowerDay, flowerOf, giftNow, hourOfDay, opened, pressedNow, whiteFlower } from "../src/flower.ts";

const UNTOUCHED: FlowerDay = { sat: [] };
const LIT: FlowerDay = { lit: 7, sat: [] };
const hours = (from: number, to: number): number[] => Array.from({ length: 200 }, (_, i) => from + ((to - from) * i) / 199);

describe("the hour of an altar's day", () => {
  it("goes on past midnight until the next one begins", () => {
    expect(hourOfDay(new Date(2026, 11, 30, 22, 30))).toBe(22.5);
    expect(hourOfDay(new Date(2026, 11, 31, 2, 0))).toBe(26);
    expect(hourOfDay(new Date(2026, 11, 31, 4, 0))).toBe(4);
  });
});

describe("how far the day's flower has opened", () => {
  it("is not at all while the lamps wait", () => {
    expect(opened(UNTOUCHED, 11)).toBe(0);
  });
  it("is a little once they are lit", () => {
    expect(opened(LIT, 7.1)).toBeGreaterThan(0.1);
    expect(opened(LIT, 7.1)).toBeLessThan(0.5);
  });
  it("grows all the while that somebody sits", () => {
    const all = hours(8, 8.5).map((hour) => opened({ lit: 7, sat: [[8, 8.5]] }, hour));
    expect(all).toEqual([...all].sort((a, b) => a - b));
    expect(all[0]).toBeCloseTo(opened(LIT, 8));
  });
  it("is all the way by the last bell, and stays so", () => {
    const day: FlowerDay = { lit: 7, sat: [[8, 8.5]] };
    expect([opened(day, 8.5), opened(day, 20)]).toEqual([1, 1]);
  });
  it("is all the way for somebody who sits again", () => {
    expect(opened({ lit: 7, sat: [[8, 8.5], [19, 20]] }, 19.1)).toBe(1);
  });
  it("is all the way after a sitting by lamps that nobody lit", () => {
    expect(opened({ sat: [[8, 8.5]] }, 9)).toBe(1);
  });
});

describe("how much of it has fallen", () => {
  it("is nothing by day, and more and more through the night", () => {
    expect([fallen(LIT, 12), fallen(LIT, 18)]).toEqual([0, 0]);
    const night = hours(19.5, 27.99).map((hour) => fallen(LIT, hour));
    expect(night).toEqual([...night].sort((a, b) => a - b));
    expect(night.at(-1)).toBeGreaterThan(0.99);
  });
  it("is nothing from one that is still in bud", () => {
    expect(fallen(UNTOUCHED, 27)).toBe(0);
  });
  it("is nothing yet when its lamps are lit at ten at night", () => {
    expect(fallen({ lit: 22, sat: [] }, 22)).toBe(0);
    expect(fallen({ lit: 22, sat: [] }, 23)).toBeGreaterThan(0);
  });
  it("stays as it is while somebody sits", () => {
    const day: FlowerDay = { lit: 7, sat: [[21, 22]] };
    expect(fallen(day, 21.9)).toBeCloseTo(fallen(day, 21));
    expect(fallen(day, 21)).toBeGreaterThan(0);
    expect(fallen(day, 23)).toBeGreaterThan(fallen(day, 22));
  });
  it("is all of it before the next one comes, however late they sat", () => {
    expect(fallen({ lit: 22, sat: [[22, 23], [25, 27]] }, 27.999)).toBeGreaterThan(0.99);
  });
});

describe("a flower that is given", () => {
  const gift = { day: "2026-12-29", before: "babaji" };
  it("stays through its day and is gone in the morning", () => {
    expect(giftNow(gift, new Date(2026, 11, 29, 23, 0))).toEqual(gift);
    expect(giftNow(gift, new Date(2026, 11, 30, 2, 0))).toEqual(gift);
    expect(giftNow(gift, new Date(2026, 11, 30, 6, 0))).toBeUndefined();
  });
  it("is pressed in the book from the next morning on", () => {
    expect(pressedNow(gift, undefined, new Date(2026, 11, 30, 2, 0))).toBeUndefined();
    expect(pressedNow(gift, undefined, new Date(2026, 11, 30, 6, 0))).toBe("2026-12-29");
  });
  it("leaves the one before it in the book until then", () => {
    expect(pressedNow(gift, "2026-12-20", new Date(2026, 11, 29, 12, 0))).toBe("2026-12-20");
  });
  it("doesn't take the place of a later one, which a copy has brought", () => {
    expect(pressedNow(gift, "2026-12-30", new Date(2027, 0, 1, 12, 0))).toBe("2026-12-30");
  });
});

describe("which flower a day has", () => {
  it("is another one than the day before", () => {
    expect(flowerOf("2027-01-01").name).not.toBe(flowerOf("2027-01-02").name);
  });
  it("is the same one all day, wherever that day is", () => {
    expect(flowerOf("2027-01-01")).toEqual(flowerOf("2027-01-01"));
  });
});

describe("the white flower", () => {
  const nights = Array.from({ length: 365 }, (_, i) => new Date(2027, 0, 1 + i, 24, 0));
  it("opens in one night of the year", () => {
    expect(nights.filter((night) => whiteFlower(night) > 0)).toHaveLength(1);
  });
  it("opens after dark, and is gone before morning", () => {
    const [night] = nights.filter((one) => whiteFlower(one) > 0);
    const at = (hour: number) => whiteFlower(new Date(night!.getTime() + (hour - 24) * 3_600_000));
    expect([at(19), at(28)]).toEqual([0, 0]);
    expect(at(21)).toBeLessThan(at(24));
    expect(at(24.5)).toBe(1);
  });
});
