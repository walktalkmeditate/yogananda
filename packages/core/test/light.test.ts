import { describe, expect, it } from "vitest";
import { lightAt } from "../src/light.ts";

describe("lightAt", () => {
  it("is brightest at midday", () => {
    const hours = Array.from({ length: 24 }, (_, h) => lightAt(h).day);
    expect(hours.indexOf(Math.max(...hours))).toBe(12);
  });
  it("shows stars at midnight and none at noon", () => {
    expect([lightAt(0).stars, lightAt(12).stars]).toEqual([1, 0]);
  });
  it("puts the sun below the horizon at night", () => {
    expect(lightAt(23).sun).toBeLessThan(0);
  });
  it("lights the lamps more strongly at dusk than at noon", () => {
    expect(lightAt(19).lamps).toBeGreaterThan(lightAt(12).lamps);
  });
  it("changes smoothly, with no jump at midnight", () => {
    expect(lightAt(23.99).day).toBeCloseTo(lightAt(0).day, 1);
  });
  it("treats hour 24 as midnight", () => {
    expect(lightAt(24)).toEqual(lightAt(0));
  });
});
