import { describe, expect, it } from "vitest";
import { callsBetween, type Cue, shownAt } from "../src/scenes.ts";

const cues: Cue[] = [
  { at: 0, place: "dark", hour: 14 },
  { at: 20, place: "himalaya", hour: 18, over: 10 },
  { at: 40, seen: "babaji", calls: true },
  { at: 60, inward: 1, over: 4 },
  { at: 80, seen: "nobody", inward: 0, over: 4 },
  { at: 100, place: "within" },
];

describe("what is shown while a chapter is read", () => {
  it("begins in the dark", () => {
    expect(shownAt(cues, 5)).toMatchObject({ up: 0, seen: undefined, seenHow: 0, hour: 14, inward: 0 });
  });
  it("lets a place come up out of the dark, and stay", () => {
    const early = shownAt(cues, 21);
    expect(early.place).toBe("himalaya");
    expect(early.up).toBeGreaterThan(0);
    expect(early.up).toBeLessThan(1);
    expect(shownAt(cues, 40)).toMatchObject({ place: "himalaya", up: 1 });
  });
  it("moves the hour over as many seconds as the scene says", () => {
    expect([20, 25, 30, 90].map((at) => shownAt(cues, at).hour)).toEqual([14, 16, 18, 18]);
  });
  it("lets someone come, and go again", () => {
    expect(shownAt(cues, 39).seenHow).toBe(0);
    expect(shownAt(cues, 50)).toMatchObject({ seen: "babaji", seenHow: 1 });
    const going = shownAt(cues, 81);
    expect(going.seen).toBe("babaji");
    expect(going.seenHow).toBeLessThan(1);
    expect(shownAt(cues, 90)).toMatchObject({ seen: undefined, seenHow: 0 });
  });
  it("lets one place go before another comes", () => {
    expect(shownAt(cues, 100.5).place).toBe("himalaya");
    expect(shownAt(cues, 110)).toMatchObject({ place: "within", up: 1 });
  });
  it("goes on from where a level was, if a scene comes before the last one was done", () => {
    const quick: Cue[] = [{ at: 0, wonder: 1, over: 10 }, { at: 5, wonder: 0, over: 10 }];
    expect(shownAt(quick, 5).wonder).toBeCloseTo(0.5);
    expect(shownAt(quick, 10).wonder).toBeCloseTo(0.25);
    expect(shownAt(quick, 20).wonder).toBe(0);
  });
  it("doesn't let someone who stays go away and come back", () => {
    const again: Cue[] = [{ at: 0, seen: "babaji" }, { at: 30, seen: "babaji" }];
    expect(shownAt(again, 30.5)).toMatchObject({ seen: "babaji", seenHow: 1 });
  });
});

describe("a call in the mountains", () => {
  it("is heard once, when the voice comes to it", () => {
    expect([callsBetween(cues, 39.9, 40), callsBetween(cues, 40, 40.1)]).toEqual([true, false]);
  });
  it("isn't heard when the reader goes to another part of the chapter", () => {
    expect([callsBetween(cues, 10, 70), callsBetween(cues, 70, 10)]).toEqual([false, false]);
  });
});
