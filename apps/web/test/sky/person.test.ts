import { expect, it } from "vitest";
import { distances } from "../../src/sky/person.ts";

/** A filled square in the middle of a larger one. */
const SIDE = 20;
const covered = Array.from({ length: SIDE * SIDE }, (_, i) => {
  const [x, y] = [i % SIDE, Math.floor(i / SIDE)];
  return x >= 5 && x < 15 && y >= 5 && y < 15 ? 1 : 0;
});
const far = distances(covered, SIDE);
const at = (x: number, y: number): number => far[y * SIDE + x]!;

it("knows how far it is to the outline, from without and from within", () => {
  expect([at(10, 2), at(2, 10), at(17, 10)]).toEqual([3, 3, 3]);
  expect(at(2, 2)).toBeCloseTo(Math.hypot(3, 3));
  expect(at(10, 10)).toBeCloseTo(-5);
});

it("has the lowest row first, as the graphics card does", () => {
  const top = distances(Array.from({ length: SIDE * SIDE }, (_, i) => (i < SIDE ? 1 : 0)), SIDE);
  expect(top[0]).toBeGreaterThan(15);
  expect(top[(SIDE - 1) * SIDE]).toBeLessThan(0);
});
