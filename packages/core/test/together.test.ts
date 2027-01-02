import { expect, test } from "vitest";
import { hangs } from "../src/together.ts";

const LAMPS = Array.from({ length: 200 }, (_, i) => i.toString(16).padStart(16, "0"));
const anywhere = (): boolean => true;

test("a lamp hangs in the same place for as long as it burns", () => {
  expect(hangs("a1b2", 0.5, anywhere)).toEqual(hangs("a1b2", 0.5, anywhere));
});
test("lamps hang all over the sky, and never outside the window", () => {
  const all = LAMPS.map((lamp) => hangs(lamp, 1.8, anywhere)!);
  expect(all.every(({ x, y }) => Math.abs(x) < 0.9 && y > 0 && y < 0.5)).toBe(true);
  expect([Math.min(...all.map(({ x }) => x)) < -0.7, Math.max(...all.map(({ x }) => x)) > 0.7]).toEqual([true, true]);
});
test("none hangs where something stands before it", () => {
  const isFree = (x: number): boolean => Math.abs(x) > 0.15;
  expect(LAMPS.every((lamp) => Math.abs(hangs(lamp, 0.5, isFree)!.x) > 0.15)).toBe(true);
});
test("where there is no room, none hangs", () => expect(hangs("a1b2", 0.5, () => false)).toBeUndefined());
