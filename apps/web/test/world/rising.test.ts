import { describe, expect, it } from "vitest";
import type { Pane } from "../../src/world/layout.ts";
import { wayUp } from "../../src/world/rising.ts";

const pane = (x: number, top: number, wide: number): Pane => ({ left: x - wide / 2, right: x + wide / 2, top, bottom: top - wide * 1.25 });
const desk = { wide: 1.76, pictures: [-0.68, -0.34, 0, 0.34, 0.68].map((x) => pane(x, x ? 0.19 : 0.24, x ? 0.23 : 0.27)), tip: { x: -0.79, y: -0.27 }, eye: { x: 0, y: 0.35 } };
const phone = { wide: 0.5, pictures: [pane(-0.15, 0.3, 0.13), pane(0, 0.33, 0.15), pane(0.15, 0.3, 0.13), pane(-0.16, 0, 0.13), pane(0.16, 0, 0.13)], tip: { x: -0.2, y: -0.25 }, eye: { x: 0, y: 0.4 } };
/** Where a face is in its picture, in shares of it. */
const face = ({ left, right, top, bottom }: Pane): Pane => ({ left: left + (right - left) * 0.24, right: right - (right - left) * 0.24, top: top - (top - bottom) * 0.1, bottom: top - (top - bottom) * 0.62 });

describe.each([["a desk", desk], ["a phone", phone]])("the way of the ember on %s", (_, { wide, pictures, tip, eye }) => {
  const way = wayUp(tip, eye, pictures, wide);
  const along = Array.from({ length: 101 }, (_, i) => way(i / 100));
  it("goes from the stick to the star", () => {
    for (const [i, { x, y }] of [[0, tip], [100, eye]] as const) {
      expect(along[i]!.x).toBeCloseTo(x);
      expect(along[i]!.y).toBeCloseTo(y);
    }
  });
  it("crosses nobody's face", () => {
    for (const { left, right, top, bottom } of pictures.map(face)) expect(along.some(({ x, y }) => x > left && x < right && y < top && y > bottom)).toBe(false);
  });
  it("stays in the window, and never falls back", () => {
    expect(along.every(({ x, y }) => Math.abs(x) < wide / 2 && y < 0.5)).toBe(true);
    expect(along.slice(1).every(({ y }, i) => y > along[i]!.y - 0.02)).toBe(true);
  });
});
