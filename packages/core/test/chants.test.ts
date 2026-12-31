import { describe, expect, it } from "vitest";
import { type Chant, clausesOf, inwardAt, sungAt } from "../src/chants.ts";

const chant: Chant = {
  id: "door",
  title: "Door of My Heart",
  by: "Paramhansa Yogananda",
  seconds: 200,
  stages: { softer: 60, within: 100, silence: 150 },
  lines: [
    { at: 7, words: [["Door", 7], ["of", 8], ["my", 9], ["heart", 10]] },
    { at: 14, words: [["open", 14], ["wide", 15]] },
  ],
};

describe("sungAt", () => {
  it("has nothing to show while only the drone sounds", () => {
    expect(sungAt(chant, 3)).toBeUndefined();
  });
  it("shows the first line a little before it is sung, with no word of it lit", () => {
    expect(sungAt(chant, 6)).toEqual({ line: 0, words: 0 });
  });
  it("lights each word as it is sung", () => {
    expect(sungAt(chant, 9.2)).toEqual({ line: 0, words: 3 });
  });
  it("goes to the next line when it comes", () => {
    expect(sungAt(chant, 14.1)).toEqual({ line: 1, words: 1 });
  });
  it("has nothing left to show in the silence", () => {
    expect(sungAt(chant, 151)).toBeUndefined();
  });
});

describe("inwardAt", () => {
  const seconds = Array.from({ length: 2001 }, (_, i) => i / 10);
  it("is all outside while everyone sings together", () => {
    for (const at of [0, 30, 59]) expect(inwardAt(chant, at)).toBe(0);
  });
  it("goes further in at each stage", () => {
    const [softer, within, silence] = [99, 149, 199].map((at) => inwardAt(chant, at));
    expect(softer).toBeGreaterThan(0.2);
    expect(within).toBeGreaterThan(softer! + 0.2);
    expect(silence).toBe(1);
  });
  it("never turns back, and never jumps", () => {
    for (const at of seconds.slice(1)) {
      const step = inwardAt(chant, at) - inwardAt(chant, at - 0.1);
      expect(step).toBeGreaterThanOrEqual(0);
      expect(step).toBeLessThan(0.01);
    }
  });
});

describe("clausesOf", () => {
  const line = (...words: string[]) => ({ at: 0, words: words.map((word, i): [string, number] => [word, i]) });
  it("ends a clause at every mark that a singer breathes at", () => {
    expect(clausesOf(line("Door", "of", "my", "heart,", "open", "wide."))).toEqual([["Door", "of", "my", "heart,"], ["open", "wide."]]);
  });
  it("keeps a line without marks whole", () => {
    expect(clausesOf(line("Thou", "and", "I"))).toEqual([["Thou", "and", "I"]]);
  });
});
