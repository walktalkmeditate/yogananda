import { describe, expect, it } from "vitest";
import { keepDetail, type Known } from "../../src/scenes/detail";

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
  it("goes on drawing less until a frame is done within a beat of the screen, if one step isn't enough for that", () => {
    const beats = (detail: number) => Math.ceil((30 * detail * detail) / 16.7) * 16.7;
    expect(beats(0.8)).toBe(beats(1));
    expect(beats(play(600, beats))).toBe(16.7);
  });
  it("goes no further once frames are on time, however little the last step brought", () => {
    let nth = 0;
    const isLate = (detail: number) => nth++ % (detail < 0.9 ? 10 : 5) === 0;
    expect(play(600, (detail) => (isLate(detail) ? 33.4 : 16.7))).toBe(0.8);
  });
  it("isn't misled by one long pause now and then", () => {
    const next = keepDetail();
    const details = Array.from({ length: 600 }, (_, i) => next(i % 30 === 20 ? 90 : 16.7));
    expect(Math.min(...details)).toBe(1);
  });
  it("draws in full throughout when 50 a second is all the screen can show", () => {
    const next = keepDetail();
    const details = Array.from({ length: 600 }, () => next(20));
    expect(Math.min(...details)).toBe(1);
  });
  it("tells what a device can keep up with once it does, and nothing before", () => {
    const told: Known[] = [];
    const next = keepDetail({ detail: 1 }, (known) => told.push(known));
    let detail = 1;
    for (let i = 0; i < 300; i += 1) detail = next(detail > 0.7 ? 33.4 : 16.7);
    expect(told).toEqual([{ detail: 0.64 }]);
  });
  it("tells that a device is best left alone when drawing less was no help", () => {
    const told: Known[] = [];
    const next = keepDetail({ detail: 1 }, (known) => told.push(known));
    for (let i = 0; i < 600; i += 1) next(33);
    expect(told).toEqual([{ detail: 1, pace: 33 }]);
  });
  it("doesn't try again what it is told about a device that holds the pace itself", () => {
    const next = keepDetail({ detail: 1, pace: 33 });
    const details = Array.from({ length: 600 }, () => next(33));
    expect(Math.min(...details)).toBe(1);
  });
  it("goes back to what was known of a device that now holds the pace itself", () => {
    const next = keepDetail({ detail: 0.64 });
    let detail = 0.64;
    for (let i = 0; i < 250; i += 1) detail = next(33.3);
    expect(detail).toBe(0.64);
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
  it("isn't misled by frames that are late because something else is made ready", () => {
    const next = keepDetail();
    let detail = 1;
    const isLate = (i: number) => i % 60 === 40;
    for (let i = 0; i < 900; i += 1) detail = next(isLate(i) ? 120 : 8.3, isLate(i));
    expect(detail).toBe(1);
  });
  it("is sharp again some time after whatever slowed the device is over", () => {
    let nth = 0;
    expect(play(2400, (detail) => (nth++ < 300 ? 40 * detail : 16.7))).toBe(1);
  });
  it("seldom tries again what was too much before", () => {
    const next = keepDetail();
    let [detail, late] = [1, 0];
    for (let i = 0; i < 18_000; i += 1) {
      const took = 34 * detail;
      if (took > 24) late += 1;
      detail = next(took);
    }
    expect(late).toBeLessThan(500);
  });
  it("never drops below half detail", () => {
    expect(play(3000, (detail) => 400 * detail)).toBeGreaterThanOrEqual(0.5);
  });
  it("ignores the long gap after a tab comes back", () => {
    expect(play(600, () => 5000)).toBe(1);
  });
});
