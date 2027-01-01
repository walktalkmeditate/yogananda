import { describe, expect, it } from "vitest";
import type { Point } from "../src/air.ts";
import { Circling } from "../src/circling.ts";

const circle = (turns: number, radius = 0.15, steps = 40): Point[] =>
  Array.from({ length: Math.ceil(turns * steps) + 1 }, (_, i) => {
    const angle = (i / steps) * 2 * Math.PI;
    return [1 + radius * Math.sin(angle), 0.5 - radius * Math.cos(angle)];
  });
const roundsOf = (path: Point[]) => {
  const circling = new Circling();
  path.forEach((point) => circling.move(point));
  return circling.rounds;
};

describe("circling a flame", () => {
  it("counts each time around", () => {
    expect(roundsOf(circle(3.2))).toBe(3);
  });
  it("counts the other way around too", () => {
    expect(roundsOf(circle(2.2).reverse())).toBe(2);
  });
  it("doesn't mind how large the circle is", () => {
    expect([roundsOf(circle(1.2, 0.06)), roundsOf(circle(1.2, 0.4))]).toEqual([1, 1]);
  });
  it("counts a wide, flat circle before five pictures in a row", () => {
    const flat = Array.from({ length: 3 * 138 + 8 }, (_, i): Point => [0.8 - 0.47 * Math.sin((i / 138) * 2 * Math.PI), 0.4 + 0.1 * Math.cos((i / 138) * 2 * Math.PI)]);
    expect(roundsOf(flat)).toBe(3);
  });
  it("counts them when the hand goes around quickly", () => {
    const quick = (steps: number) => Array.from({ length: Math.ceil(3.15 * steps) }, (_, i): Point => [0.8 - 0.47 * Math.sin((i / steps) * 2 * Math.PI), 0.4 + 0.1 * Math.cos((i / steps) * 2 * Math.PI)]);
    expect([60, 48, 40].map((steps) => roundsOf(quick(steps)))).toEqual([3, 3, 3]);
  });
  it("doesn't hold against it which way the flame was brought up", () => {
    const up = Array.from({ length: 10 }, (_, i): Point => [1, 1.05 - i * 0.027]);
    const around = (way: number) => circle(2.2).map(([x, y]): Point => [1 + way * (x - 1), 1.15 - y]);
    expect([roundsOf([...up, ...around(1)]), roundsOf([...up, ...around(-1)])]).toEqual([2, 2]);
  });
  it("says so at the moment a circle closes", () => {
    const circling = new Circling();
    expect(circle(2.2).filter((point) => circling.move(point))).toHaveLength(2);
  });
  it("closes the last circle for a hand that lets go most of the way around", () => {
    const letGoAfter = (turns: number) => {
      const circling = new Circling();
      circle(turns).forEach((point) => circling.move(point));
      return [circling.close(), circling.rounds];
    };
    expect([letGoAfter(2.85), letGoAfter(2.5), letGoAfter(0.85)]).toEqual([[true, 3], [false, 2], [false, 0]]);
  });
  it("doesn't count waving from side to side", () => {
    expect(roundsOf(Array.from({ length: 200 }, (_, i) => [1 + 0.2 * Math.sin(i / 5), 0.5]))).toBe(0);
  });
  it("doesn't count carrying it across", () => {
    expect(roundsOf(Array.from({ length: 100 }, (_, i) => [0.5 + i / 100, 0.6 - 0.2 * Math.sin(i / 32)]))).toBe(0);
  });
  it("doesn't count a hand that only trembles", () => {
    expect(roundsOf(circle(20, 0.004))).toBe(0);
  });
});
