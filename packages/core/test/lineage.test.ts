import { describe, expect, it } from "vitest";
import { carriedFlame } from "../src/lineage.ts";

describe("carriedFlame", () => {
  it("rests on the first lamp before the scroll begins", () => {
    expect(carriedFlame(0).strength).toBe(0);
  });
  it("burns brightest on the way", () => {
    expect(carriedFlame(0.5).strength).toBe(1);
  });
  it("starts from the first lamp and ends at the next", () => {
    expect([carriedFlame(0).along, carriedFlame(1).along]).toEqual([0, 1]);
  });
  it("lights the next lamp only as it arrives", () => {
    expect([carriedFlame(0.6).arrives, carriedFlame(0.95).arrives]).toEqual([false, true]);
  });
});
