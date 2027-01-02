import { describe, expect, it } from "vitest";
import { burnsUntil, lightThrough } from "../src/lamp.ts";

describe("the lamp outside the altar", () => {
  it("burns until the altar's morning, as the clock on the wall says", () => {
    expect(burnsUntil("2027-01-01")).toBe("2027-01-02T04:00");
  });
  it("burns over the end of a month and of a year", () => {
    expect(burnsUntil("2026-12-31")).toBe("2027-01-01T04:00");
    expect(burnsUntil("2028-02-28")).toBe("2028-02-29T04:00");
  });
});

describe("the light it stands in", () => {
  const byTheClock = (minute: number) => minute / 60;

  it("is the night's at midnight, and the day's at noon", () => {
    const light = lightThrough(byTheClock);
    expect(light[0]).toEqual({ minute: 0, picture: "1" });
    expect(light.filter(({ minute }) => minute <= 12 * 60).at(-1)?.picture).toBe("12");
  });
  it("changes as the sky does, and at no other time", () => {
    const pictures = lightThrough(byTheClock).map(({ picture }) => picture);
    expect(pictures).toEqual(["1", "5.5", "6.7", "9", "12", "15", "17.3", "18.5", "20.5", "1"]);
  });
  it("goes with the sun, whatever the clock says", () => {
    const late = lightThrough((minute) => (minute / 60 + 22) % 24);
    const dawn = (light: ReturnType<typeof lightThrough>) => light.find(({ picture }) => picture === "6.7")!.minute;
    expect(dawn(late) - dawn(lightThrough(byTheClock))).toBe(120);
  });
});
