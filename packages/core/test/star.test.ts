import { expect, it } from "vitest";
import { starInStillness } from "../src/star.ts";

it("stays closed for the first while", () => {
  expect(starInStillness(44)).toBe(0);
});
it("opens slowly, and is open for a few minutes", () => {
  expect(starInStillness(55)).toBeCloseTo(0.5, 1);
  expect(starInStillness(65)).toBe(1);
  expect(starInStillness(200)).toBe(1);
});
it("closes again by itself, so that an altar that stands for hours shows the sky", () => {
  expect(starInStillness(300)).toBe(0);
  expect(starInStillness(599)).toBe(0);
});
it("comes back every ten minutes", () => {
  expect(starInStillness(600 + 100)).toBe(1);
});
it("is open for someone who asks to see it", () => {
  expect(starInStillness(Infinity)).toBe(1);
});
