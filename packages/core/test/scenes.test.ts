import { describe, expect, it } from "vitest";
import { callsBetween, type Cue, placesFrom, shownAt } from "../src/scenes.ts";

const cues: Cue[] = [
  { at: 0, place: "dark", hour: 14 },
  { at: 20, place: "himalaya", hour: 18 },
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
    const evening: Cue[] = [{ at: 0, place: "himalaya", hour: 14 }, { at: 20, hour: 18, over: 10 }];
    expect([20, 25, 30, 90].map((at) => shownAt(evening, at).hour)).toEqual([14, 16, 18, 18]);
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
  it("keeps a place in its own hour while it goes, and gives the next one its own from the start", () => {
    const journey: Cue[] = [{ at: 0, place: "street", hour: 22 }, { at: 50, place: "sea", hour: 33, over: 8 }];
    expect(shownAt(journey, 51)).toMatchObject({ place: "street", hour: 22 });
    expect(shownAt(journey, 53)).toMatchObject({ place: "sea", hour: 33 });
  });
  it("lets clouds, rain and a melting world come and go like everything else", () => {
    const storm: Cue[] = [{ at: 0, place: "sea" }, { at: 10, clouds: 1, rain: 0.8, melts: 1, over: 4 }];
    expect(shownAt(storm, 9)).toMatchObject({ clouds: 0, rain: 0, melts: 0 });
    expect(shownAt(storm, 14)).toMatchObject({ clouds: 1, rain: 0.8, melts: 1 });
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

describe("the places that are needed soon", () => {
  const journey: Cue[] = [{ at: 0, place: "dark" }, { at: 40, place: "street" }, { at: 200, place: "sea" }, { at: 260, seen: "babaji" }, { at: 300, place: "dark" }, { at: 900, place: "street" }];
  it("are the one the voice is in, and those it comes to within this time", () => {
    expect(placesFrom(journey, 100, 120)).toEqual(["street", "sea"]);
  });
  it("don't name a place twice", () => {
    expect(placesFrom(journey, 250, 1000)).toEqual(["sea", "street"]);
  });
  it("are at least the next one, however far off it is", () => {
    expect(placesFrom(journey, 400, 60)).toEqual(["street"]);
  });
  it("are the last one, after which there is only the dark", () => {
    expect(placesFrom([...journey, { at: 1000, place: "dark" }], 1100, 60)).toEqual(["street"]);
  });
  it("are none in a chapter that stays in the dark", () => {
    expect(placesFrom([{ at: 0, place: "dark" }], 10, 60)).toEqual([]);
  });
});
