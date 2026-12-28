import { describe, expect, it } from "vitest";
import { SITTING_S, sittingAt } from "../src/sitting.ts";

const seconds = Array.from({ length: SITTING_S * 10 + 1 }, (_, i) => i / 10);

describe("one minute", () => {
  it("begins and ends with the flame in its lamp and the world as it was", () => {
    for (const at of [0, SITTING_S]) expect(sittingAt(at)).toEqual({ risen: 0, dark: 0, whirling: 0, formed: 0 });
  });
  it("holds the light in the dark through the middle", () => {
    for (const at of [22, 30, 45]) expect(sittingAt(at)).toEqual({ risen: 1, dark: 1, whirling: 0, formed: 1 });
  });
  it("gathers as whirling light before the light takes form", () => {
    const first = (part: "whirling" | "formed") => seconds.find((at) => sittingAt(at)[part] > 0.5)!;
    expect(first("whirling")).toBeLessThan(first("formed"));
  });
  it("never jumps", () => {
    for (const at of seconds.slice(1)) {
      const [before, now] = [sittingAt(at - 0.1), sittingAt(at)];
      for (const part of ["risen", "dark", "whirling", "formed"] as const) {
        expect(Math.abs(now[part] - before[part])).toBeLessThan(0.06);
      }
    }
  });
});
