import { describe, expect, it } from "vitest";
import { BEADS, beadAt, feltAt, GURU, Pull } from "../src/mala.ts";

describe("the beads under a thumb that keeps pulling", () => {
  it("begin at the guru bead and go through all 108", () => {
    expect([0, 1, 2, 108].map(beadAt)).toEqual([GURU, 1, 2, BEADS]);
  });
  it("come to the guru bead again, which is never crossed: the mala turns around", () => {
    expect([109, 110, 111, 217].map(beadAt)).toEqual([GURU, 108, 107, 1]);
  });
  it("and begin again after that", () => {
    expect([218, 219].map(beadAt)).toEqual([GURU, 1]);
  });
  it("have the last bead behind the first", () => {
    expect([-1, -2].map(beadAt)).toEqual([1, 2]);
  });
});

describe("one pull", () => {
  const drag = (pull: Pull, ...ys: number[]) => ys.map((y) => pull.move(y));
  it("is one bead, however far the thumb goes", () => {
    const pull = new Pull(0, 60);
    drag(pull, 20, 80, 300);
    expect(pull.end()).toBe(1);
  });
  it("brings the bead along with the thumb, and holds it there", () => {
    const pull = new Pull(100, 60);
    const [near, far, farther] = drag(pull, 130, 190, 400) as [number, number, number];
    expect(near).toBeCloseTo(0.5, 1);
    expect(far).toBeGreaterThan(0.9);
    expect(farther).toBeGreaterThan(far);
    expect(farther).toBeLessThan(1.25);
  });
  it("that barely moves is no bead", () => {
    const pull = new Pull(0, 60);
    drag(pull, 9);
    expect(pull.end()).toBe(0);
  });
  it("the other way takes one back", () => {
    const pull = new Pull(200, 60);
    drag(pull, 150);
    expect(pull.end()).toBe(-1);
  });
  it("that comes back before it is let go is no bead", () => {
    const pull = new Pull(0, 60);
    drag(pull, 50, 4);
    expect(pull.end()).toBe(0);
  });
});

describe("what a thumb feels", () => {
  const round = (from: number, by: 1 | -1) => Array.from({ length: BEADS + 1 }, (_, i) => feltAt(from + by * (i + 1), by));

  it("is a bead like any other until the last of a round, then the guru bead", () => {
    expect(round(0, 1)).toEqual([...Array(BEADS - 1).fill("bead"), "last", "guru"]);
  });
  it("is the same on the way back", () => {
    expect(round(BEADS + 1, 1)).toEqual(round(0, 1));
  });
  it("is the same for someone who goes back over their beads", () => {
    expect(round(BEADS + 1, -1)).toEqual(round(0, 1));
  });
});
