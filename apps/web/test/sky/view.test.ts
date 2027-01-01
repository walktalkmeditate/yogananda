import { describe, expect, it } from "vitest";
import { layOut, placeIn, poseOf, touched } from "../../src/sky/view.ts";

const phone = layOut(390, 780);
const desk = layOut(1512, 860);

describe("where the sky lies in the window", () => {
  it("is whole, above the words, on a phone and on a desk", () => {
    for (const [view, wide, high] of [[phone, 390, 780], [desk, 1512, 860], [layOut(844, 390), 844, 390]] as const) {
      expect(view.x - view.edge).toBeGreaterThanOrEqual(0);
      expect(view.x + view.edge).toBeLessThanOrEqual(wide);
      expect(view.y - view.edge).toBeGreaterThanOrEqual(0);
      expect(view.y + view.edge).toBeLessThanOrEqual(high);
    }
  });
});

describe("the years around the one in front", () => {
  it("has one in the middle, as large as it can be", () => {
    expect(poseOf(0, false)).toEqual({ x: 0, y: 0, size: 1, turn: 0, flat: 1, shown: 1 });
  });
  it("has the others small, apart from each other and from the one in front", () => {
    for (const isWide of [true, false]) {
      const poses = [-2, -1, 1, 2].map((away) => poseOf(away, isWide));
      poses.forEach(({ x, y, size }, i) => {
        expect(size).toBeLessThan(0.3);
        expect(Math.hypot(x, y)).toBeGreaterThan(1 + size * 0.5);
        for (const other of poses.slice(i + 1)) expect(Math.hypot(x - other.x, y - other.y)).toBeGreaterThan(size + other.size);
      });
    }
  });
  it("doesn't show those that are further off", () => {
    expect(poseOf(3, true).shown).toBe(0);
    expect(poseOf(-7, true).shown).toBe(0);
  });
  it("lets one come nearer without a leap", () => {
    for (let away = -3; away < 3; away += 0.01) {
      const [one, next] = [poseOf(away, true), poseOf(away + 0.01, true)];
      expect(Math.hypot(one.x - next.x, one.y - next.y)).toBeLessThan(0.12);
    }
  });
});

describe("a place under a finger", () => {
  const still = { spin: 0, lean: 0, turned: 0 };
  it("is as far out, and as far round from the top", () => {
    const above = placeIn(phone, still, phone.x, phone.y - phone.edge / 2);
    expect(above.out).toBeCloseTo(0.5);
    expect(above.turn).toBeCloseTo(0);
    expect(placeIn(phone, still, phone.x + phone.edge, phone.y).turn).toBeCloseTo(0.25);
  });
  it("is the same place of the sky, however it is turned and leaned", () => {
    const hand = { spin: 0.7, lean: 0.9, turned: -2.1 };
    const at = touched(phone, hand, { out: 0.6, turn: 0.3 });
    const back = placeIn(phone, hand, at.x, at.y);
    expect(back.out).toBeCloseTo(0.6);
    expect(back.turn).toBeCloseTo(0.3);
  });
});
