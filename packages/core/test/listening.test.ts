import { describe, expect, it } from "vitest";
import { Dusk, timeLeft } from "../src/listening.ts";

const MINUTE = 60;
const CHAPTER = 40 * MINUTE;

describe("dusk, when the voice stops by itself", () => {
  it("never comes if nobody asked for it", () => {
    const dusk = new Dusk("never");
    dusk.listen(10_000);
    expect([dusk.isOver, dusk.lowered(1)]).toEqual([false, 0]);
  });
  it("comes after the minutes that were asked for", () => {
    const dusk = new Dusk(15);
    dusk.listen(14.9 * MINUTE);
    expect(dusk.isOver).toBe(false);
    dusk.listen(0.1 * MINUTE);
    expect(dusk.isOver).toBe(true);
  });
  it("lowers the lamp over the last two minutes", () => {
    const dusk = new Dusk(15);
    dusk.listen(13 * MINUTE);
    expect(dusk.lowered(CHAPTER)).toBe(0);
    dusk.listen(MINUTE);
    expect(dusk.lowered(CHAPTER)).toBeCloseTo(0.5);
    dusk.listen(5 * MINUTE);
    expect(dusk.lowered(CHAPTER)).toBe(1);
  });
  it("comes with the end of the chapter, if that was asked for", () => {
    const dusk = new Dusk("chapter");
    dusk.listen(200 * MINUTE);
    expect([dusk.isOver, dusk.left(CHAPTER), dusk.lowered(MINUTE)]).toEqual([false, CHAPTER, 0.5]);
  });
});

describe("the time that is left", () => {
  it.each([
    [2160, "36 minutes"],
    [2159, "36 minutes"],
    [100, "2 minutes"],
    [60, "1 minute"],
    [59, "less than a minute"],
    [0, "less than a minute"],
  ])("%i seconds are %s", (seconds, words) => {
    expect(timeLeft(seconds)).toBe(words);
  });
});
