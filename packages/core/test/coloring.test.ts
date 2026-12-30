import { describe, expect, it } from "vitest";
import { Coloring } from "../src/coloring.ts";

const after = (seconds: number) => {
  const coloring = new Coloring();
  for (let t = 0; t < seconds; t += 0.1) coloring.step(0.1);
  return coloring.here;
};

describe("color", () => {
  it("isn't there when someone arrives", () => expect(after(0)).toBe(0));
  it("has begun to come within two seconds", () => expect(after(2)).toBeGreaterThan(0));
  it("is all there within ten", () => expect(after(10)).toBe(1));
  it("comes a little more in every step", () => expect(after(5)).toBeGreaterThan(after(3)));
});
