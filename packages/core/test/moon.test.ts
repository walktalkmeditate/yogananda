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
  /* From the U.S. Naval Observatory's table of phases for 2026. */
  it.each([
    ["full moon", "2026-01-03T10:03Z", 0.5],
    ["last quarter", "2026-01-10T15:48Z", 0.75],
    ["new moon", "2026-01-18T19:52Z", 0],
    ["first quarter", "2026-01-26T04:47Z", 0.25],
    ["full moon", "2026-04-02T02:12Z", 0.5],
    ["last quarter", "2026-04-10T04:51Z", 0.75],
    ["new moon", "2026-04-17T11:52Z", 0],
    ["first quarter", "2026-04-24T02:32Z", 0.25],
    ["last quarter", "2026-08-06T02:21Z", 0.75],
    ["new moon", "2026-08-12T17:37Z", 0],
    ["first quarter", "2026-08-20T02:46Z", 0.25],
    ["full moon", "2026-08-28T04:18Z", 0.5],
    ["last quarter", "2026-12-01T06:08Z", 0.75],
    ["new moon", "2026-12-09T00:52Z", 0],
    ["first quarter", "2026-12-17T05:42Z", 0.25],
    ["full moon", "2026-12-24T01:28Z", 0.5],
    ["last quarter", "2026-12-30T18:59Z", 0.75],
  ])("knows the %s of %s to within an hour", (_, at, phase) => {
    expect(distance(moonPhase(new Date(at)), phase) * 29.53 * 24).toBeLessThan(1);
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
