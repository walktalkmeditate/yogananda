import { describe, expect, it } from "vitest";
import { Air } from "../src/air.ts";

const STEP = 1 / 60;
const speed = ([x, y]: [number, number]) => Math.hypot(x, y);
/** Dice that always fall the same way. */
const dice = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const calm = () => new Air(1.6, { breeze: 0 });
/** A hand crossing the middle of the window from left to right. */
const sweep = (air: Air, seconds: number) => {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    air.stir([0.6 + (0.4 * i) / steps, 0.5], [0.6 + (0.4 * (i + 1)) / steps, 0.5], STEP);
    air.step(STEP);
  }
};

describe("the air", () => {
  it("is still until something moves it", () => {
    const air = calm();
    for (let i = 0; i < 60; i += 1) air.step(STEP);
    expect(speed(air.at(0.8, 0.5))).toBeLessThan(1e-6);
  });
  it("moves most near the hand", () => {
    const air = calm();
    sweep(air, 0.2);
    const [near, further, far] = [speed(air.at(1, 0.5)), speed(air.at(1, 0.7)), speed(air.at(0.1, 0.05))];
    expect(near).toBeGreaterThan(further * 2);
    expect(further).toBeGreaterThan(far);
  });
  it("is pushed harder by a faster hand", () => {
    const [quick, slow] = [calm(), calm()];
    sweep(quick, 0.15);
    sweep(slow, 0.9);
    expect(speed(quick.at(1, 0.5))).toBeGreaterThan(speed(slow.at(1, 0.5)) * 2);
  });
  it("goes on moving after the hand stops, and then settles", () => {
    const air = calm();
    sweep(air, 0.2);
    const atOnce = speed(air.at(1, 0.5));
    for (let i = 0; i < 20; i += 1) air.step(STEP);
    const after = speed(air.at(1.05, 0.5));
    for (let i = 0; i < 900; i += 1) air.step(STEP);
    expect(after).toBeGreaterThan(atOnce * 0.1);
    expect(speed(air.at(1.05, 0.5))).toBeLessThan(0.01);
  });
  it("curls back around the hand's path", () => {
    const air = calm();
    sweep(air, 0.2);
    for (let i = 0; i < 6; i += 1) air.step(STEP);
    expect(air.at(0.95, 0.5)[0]).toBeGreaterThan(0);
    expect(Math.min(air.at(0.9, 0.22)[0], air.at(0.9, 0.78)[0])).toBeLessThan(0);
  });
  it("rises over a flame", () => {
    const air = calm();
    for (let i = 0; i < 120; i += 1) {
      air.warm(0.8, 0.8, 1, STEP);
      air.step(STEP);
    }
    expect(air.at(0.8, 0.6)[1]).toBeLessThan(-0.01);
  });
  it("has a breeze that reaches one place before another", () => {
    const air = new Air(1.6, { breeze: 1, roll: dice() });
    const left: number[] = [];
    const right: number[] = [];
    for (let i = 0; i < 1800; i += 1) {
      air.step(STEP);
      left.push(air.at(0.2, 0.5)[0]);
      right.push(air.at(1.4, 0.5)[0]);
    }
    const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
    const [ml, mr] = [mean(left), mean(right)];
    const over = (a: number[], b: number[], f: (x: number, y: number) => number) => a.reduce((sum, v, i) => sum + f(v, b[i]!), 0);
    const together = over(left, right, (x, y) => (x - ml) * (y - mr)) / Math.sqrt(over(left, left, (x) => (x - ml) ** 2) * over(right, right, (x) => (x - mr) ** 2));
    expect(Math.max(...left.map(Math.abs))).toBeGreaterThan(0.01);
    expect(together).toBeLessThan(0.8);
  });
  it("reaches the far side of a very wide window", () => {
    const air = new Air(4.6, { breeze: 0 });
    for (let i = 0; i < 12; i += 1) {
      air.stir([4.1 + i * 0.03, 0.5], [4.13 + i * 0.03, 0.5], STEP);
      air.step(STEP);
    }
    expect(speed(air.at(4.4, 0.5))).toBeGreaterThan(0.2);
    expect(speed(air.at(3.2, 0.5))).toBeLessThan(0.05);
  });
  it("never runs away, however wildly it is stirred", () => {
    const air = new Air(1.6, { breeze: 1, roll: dice() });
    for (let i = 0; i < 600; i += 1) {
      air.stir([i % 2 ? 0.1 : 1.5, 0.2], [i % 2 ? 1.5 : 0.1, 0.8], STEP);
      air.step(i % 50 ? STEP : 0.5);
    }
    for (const x of [0.1, 0.8, 1.5]) expect(speed(air.at(x, 0.5))).toBeLessThan(4);
  });
  it("loses its own breeze as it is calmed, but still answers a hand", () => {
    const [free, hushed] = [new Air(1.6, { roll: dice() }), new Air(1.6, { roll: dice() })];
    hushed.calm = 1;
    for (let i = 0; i < 600; i += 1) [free, hushed].forEach((air) => air.step(STEP));
    const windiest = (air: Air) => Math.max(...[0.2, 0.5, 0.8, 1.1, 1.4].map((x) => speed(air.at(x, 0.5))));
    expect(windiest(hushed)).toBeLessThan(windiest(free) * 0.12);
    sweep(hushed, 0.2);
    expect(windiest(hushed)).toBeGreaterThan(windiest(free));
  });
});
