import { describe, expect, it } from "vitest";
import { keepDetail } from "../../src/scenes/detail";

function play(frames: number, cost: (detail: number) => number) {
  const next = keepDetail();
  let detail = 1;
  for (let i = 0; i < frames; i += 1) detail = next(cost(detail));
  return detail;
}

describe("keepDetail", () => {
  it("draws in full when frames keep up", () => {
    expect(play(600, () => 16.7)).toBe(1);
  });
  it("draws less when that makes frames faster", () => {
    expect(play(600, (detail) => 60 * detail * detail)).toBeLessThan(1);
  });
  it("stays sharp when the device itself holds frames to 30 a second", () => {
    expect(play(600, () => 33.3)).toBe(1);
  });
  it("draws less on a screen that could show 120 a second, if that is what it takes", () => {
    let nth = 0;
    expect(play(900, (detail) => (detail < 0.9 ? 8.3 : 8.3 + (nth++ % 5 ? 8.3 : 0)))).toBeLessThan(1);
  });
  it("draws in full when 60 a second is all the screen can show", () => {
    expect(play(900, () => 16.7)).toBe(1);
  });
  it("forgives a slow first moment while the scene loads", () => {
    const next = keepDetail();
    let detail = 1;
    for (let i = 0; i < 300; i += 1) detail = next(i < 20 ? 70 : 16.7);
    expect(detail).toBe(1);
  });
  it("never drops below half detail", () => {
    expect(play(3000, (detail) => 400 * detail)).toBeGreaterThanOrEqual(0.5);
  });
  it("ignores the long gap after a tab comes back", () => {
    expect(play(600, () => 5000)).toBe(1);
  });
});
