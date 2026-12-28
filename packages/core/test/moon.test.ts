import { describe, expect, it } from "vitest";
import { fullMoonIn, moonPhase } from "../src/moon.ts";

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

describe("fullMoonIn", () => {
  it.each([
    ["2025-03", "2025-03-14T06:55Z"],
    ["2026-03", "2026-03-03T11:38Z"],
    ["2028-07", "2028-07-06T18:11Z"],
  ])("is within an hour of the true full moon of %s", (month, truth) => {
    const [year = 0, number = 0] = month.split("-").map(Number);
    const off = Math.abs(fullMoonIn(year, number).getTime() - new Date(truth).getTime());
    expect(off).toBeLessThan(3_600_000);
  });
});
