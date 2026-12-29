import { describe, expect, it } from "vitest";
import { skyHour, sunAt } from "../src/sun.ts";
import { placeOfZone } from "../src/zones.ts";

const CHICAGO = { latitude: 41.85, longitude: -87.65 };
const minutesApart = (a: Date, b: string) => Math.abs(a.getTime() - Date.parse(b)) / 60_000;

describe("the sun", () => {
  it.each([
    ["Chicago in midwinter", CHICAGO, "2026-12-29T12:00-06:00", "2026-12-29T07:17-06:00", "2026-12-29T16:28-06:00"],
    ["London in midsummer", { latitude: 51.5, longitude: -0.13 }, "2026-06-21T12:00+01:00", "2026-06-21T04:43+01:00", "2026-06-21T21:21+01:00"],
    ["Kolkata at the equinox", { latitude: 22.57, longitude: 88.37 }, "2026-03-20T12:00+05:30", "2026-03-20T05:44+05:30", "2026-03-20T17:50+05:30"],
  ])("rises and sets when it does in %s", (_, place, now, rise, set) => {
    const sun = sunAt(new Date(now), place);
    expect(minutesApart(sun.rise, rise)).toBeLessThan(4);
    expect(minutesApart(sun.set, set)).toBeLessThan(4);
  });
  it("still has a day and a night where it doesn't set", () => {
    const sun = sunAt(new Date("2026-06-21T12:00Z"), { latitude: 78, longitude: 15 });
    const day = (sun.set.getTime() - sun.rise.getTime()) / 3_600_000;
    expect(day).toBeGreaterThan(20);
    expect(day).toBeLessThan(24);
  });
});

describe("the hour of the sky", () => {
  const at = (time: string) => skyHour(new Date(time), CHICAGO);
  it("is six when the sun rises, however late that is", () => {
    expect(at("2026-12-29T07:17-06:00")).toBeCloseTo(6, 0);
    expect(at("2026-06-21T05:16-05:00")).toBeCloseTo(6, 0);
  });
  it("is eighteen when it sets", () => {
    expect(at("2026-12-29T16:28-06:00")).toBeCloseTo(18, 0);
  });
  it("is night long before a winter sunrise", () => {
    expect(at("2026-12-29T05:30-06:00")).toBeLessThan(4.9);
  });
  it("runs forward through the whole day, midnight too", () => {
    const start = Date.parse("2026-12-29T00:00-06:00");
    const hours = Array.from({ length: 97 }, (_, i) => skyHour(new Date(start + i * 900_000), CHICAGO));
    const steps = hours.slice(1).map((hour, i) => (hour - hours[i]! + 24) % 24);
    expect(Math.min(...steps)).toBeGreaterThan(0);
    expect(Math.max(...steps)).toBeLessThan(0.5);
  });
});

describe("a time zone", () => {
  it("says roughly where someone is", () => {
    expect(placeOfZone("America/Chicago")).toEqual({ latitude: 42, longitude: -88 });
    expect(placeOfZone("America/Argentina/Ushuaia")).toEqual({ latitude: -55, longitude: -68 });
  });
  it("is known by its older name too", () => {
    expect(placeOfZone("Asia/Calcutta")).toEqual(placeOfZone("Asia/Kolkata"));
  });
  it("may name no place", () => {
    expect(placeOfZone("UTC")).toBeUndefined();
    expect(placeOfZone("Etc/GMT+5")).toBeUndefined();
  });
});
