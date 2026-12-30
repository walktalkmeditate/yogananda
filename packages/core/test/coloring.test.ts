import { describe, expect, it } from "vitest";
import { Coloring } from "../src/coloring.ts";

const sit = (coloring: Coloring, seconds: number, from = 0) => {
  for (let still = from; still < from + seconds; still += 0.1) coloring.step(still, 0.1);
};
const move = (coloring: Coloring, seconds: number) => {
  for (let t = 0; t < seconds; t += 0.1) coloring.step(0, 0.1);
};

describe("color", () => {
  it("isn't there at first", () => {
    expect(new Coloring().here).toBe(0);
  });

  it("waits until someone has been still for a little while", () => {
    const coloring = new Coloring();
    sit(coloring, 3);
    expect(coloring.here).toBe(0);
  });

  it("comes all the way to someone who sits", () => {
    const coloring = new Coloring();
    sit(coloring, 40);
    expect(coloring.here).toBe(1);
  });

  it("is still mostly there after one small movement", () => {
    const coloring = new Coloring();
    sit(coloring, 40);
    move(coloring, 1);
    expect(coloring.here).toBeGreaterThan(0.85);
  });

  it("leaves someone who keeps moving, slowly", () => {
    const coloring = new Coloring();
    sit(coloring, 40);
    move(coloring, 6);
    expect(coloring.here).toBeGreaterThan(0.3);
    move(coloring, 20);
    expect(coloring.here).toBe(0);
  });
});
