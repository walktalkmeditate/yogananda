import { beforeEach, describe, expect, it } from "vitest";
import { Plate } from "../src/plate.ts";

describe("the photograph that wouldn't be taken", () => {
  let plate: Plate;
  const hold = (held: boolean, seconds: number) => {
    let taken = 0;
    for (let t = 0; t < seconds; t += 0.05) taken += plate.step(held, 0.05) ? 1 : 0;
    return taken;
  };
  beforeEach(() => (plate = new Plate()));

  it("shows his picture to someone who has only come", () => {
    hold(false, 60);
    expect(plate.blank).toBe(0);
  });
  it("goes blank under a hand", () => {
    hold(true, 1.5);
    expect(plate.blank).toBe(1);
  });
  it("comes back when the hand is taken away", () => {
    hold(true, 1.5);
    hold(false, 1.5);
    expect(plate.blank).toBe(0);
  });
  it("lets itself be taken once, for a hand that stays", () => expect(hold(true, 8)).toBe(1));
  it("isn't taken for a hand that leaves", () => expect(hold(true, 2)).toBe(0));
  it("comes back under the hand that asked", () => {
    hold(true, 12);
    expect(plate.blank).toBe(0);
  });
  it("can be asked again", () => {
    hold(true, 12);
    hold(false, 1);
    expect(hold(true, 5)).toBe(1);
  });
});
