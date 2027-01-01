import { describe, expect, it } from "vitest";
import { besideOf, type Eye, layOut, onDisc, placeIn, seen } from "../../src/sky/view.ts";
import { LENS } from "../../src/sky/worlds.ts";

const SIZES = [[390, 780], [1512, 860], [844, 390], [820, 1180]] as const;
const phone = layOut(390, 780);

describe("where the sky lies in the window", () => {
  it.each(SIZES)("is whole, and has room for words below: %i by %i", (wide, high) => {
    const view = layOut(wide, high);
    const edge = (LENS / view.home) * view.half;
    expect(view.x - edge).toBeGreaterThanOrEqual(0);
    expect(view.y - edge).toBeGreaterThanOrEqual(-1);
    expect(high - view.y - edge).toBeGreaterThan(high * 0.08);
  });
  it("is somewhere even in a window that has no size yet", () => {
    expect(Object.values(layOut(0, 0)).every(Number.isFinite)).toBe(true);
  });
  it.each(SIZES)("shows all of whoever sits: %i by %i", (wide, high) => {
    const view = layOut(wide, high);
    const unit = (LENS / view.seated) * view.half;
    expect(view.y - 1.15 * unit).toBeGreaterThan(0);
    expect(view.y + unit).toBeLessThan(high * 0.86);
    expect(1.1 * unit).toBeLessThan(wide / 2);
  });
});

describe("a place under a finger", () => {
  const eye: Eye = { yaw: 0.5, pitch: -0.7, away: 2.6 };
  it("is the one that is seen there, however the sky is turned", () => {
    const at = seen(phone, eye, [0.3, -0.6, 0]);
    const back = onDisc(phone, eye, at.x, at.y)!;
    expect(back[0]).toBeCloseTo(0.3);
    expect(back[1]).toBeCloseTo(-0.6);
  });
  it("is as far out as it looks, and as far round from the top", () => {
    const straight: Eye = { yaw: 0, pitch: 0, away: 2.6 };
    const unit = (LENS / 2.6) * phone.half;
    const above = placeIn(phone, straight, 0, phone.x, phone.y - unit / 2)!;
    expect(above.out).toBeCloseTo(0.5);
    expect(above.turn).toBeCloseTo(0);
    expect(placeIn(phone, straight, 0, phone.x + unit, phone.y)!.turn).toBeCloseTo(0.25);
  });
  it("goes round with the sky", () => {
    const at = seen(phone, eye, [Math.sin(1.2) * 0.5, Math.cos(1.2) * 0.5, 0]);
    expect(placeIn(phone, eye, 0.2, at.x, at.y)!.turn * 2 * Math.PI).toBeCloseTo(1);
  });
  it("is nowhere, where the sky is seen from its edge and the finger is beside it", () => {
    expect(onDisc(phone, { yaw: 0, pitch: Math.PI / 2, away: 2.6 }, phone.x, phone.y - 50)).toBeUndefined();
  });
});

describe("the years around the one in front", () => {
  const around = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].map((away) => besideOf(away));
  it("leaves that one the middle", () => {
    expect(besideOf(0)).toEqual({ x: 0, y: 0, z: 0, size: 1, shown: 1 });
  });
  it("keeps them apart from each other, and from the one in front", () => {
    around.forEach((one, i) => {
      expect(Math.hypot(one.x, one.y, one.z)).toBeGreaterThan(1 + one.size);
      for (const other of around.slice(i + 1)) expect(Math.hypot(one.x - other.x, one.y - other.y, one.z - other.z)).toBeGreaterThan(one.size + other.size);
    });
  });
  it("lets one come to the front without a leap", () => {
    for (let away = -7; away < 7; away += 0.01) {
      const [one, next] = [besideOf(away), besideOf(away + 0.01)];
      expect(Math.hypot(one.x - next.x, one.y - next.y, one.z - next.z)).toBeLessThan(0.12);
    }
  });
  it("doesn't show those that are further off", () => {
    expect(besideOf(8).shown).toBe(0);
  });
});
