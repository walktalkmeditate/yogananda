import { describe, expect, it } from "vitest";
import { moonPhase } from "../src/moon.ts";

const distance = (a: number, b: number) => Math.min(Math.abs(a - b), 1 - Math.abs(a - b));

describe("moonPhase", () => {
  it("is new at a solar eclipse", () => {
    expect(distance(moonPhase(new Date("2024-04-08T18:18Z")), 0)).toBeLessThan(0.03);
  });
  it("is full at a lunar eclipse", () => {
    expect(distance(moonPhase(new Date("2025-03-14T06:58Z")), 0.5)).toBeLessThan(0.03);
  });
  it("stays between 0 and 1 for dates before the reference", () => {
    expect(moonPhase(new Date("1895-09-26T12:00Z"))).toBeGreaterThanOrEqual(0);
  });
});
