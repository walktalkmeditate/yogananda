import { describe, expect, it } from "vitest";
import { Inviting } from "../src/inviting.ts";

const THINGS = ["letter", "book", "mala"];
/** Runs it for a while and says how long each thing stirred, in seconds. */
const stirred = (inviting: Inviting, seconds: number, still = 0) => {
  const times: Record<string, number> = {};
  for (let t = 0; t < seconds; t += 0.05) {
    inviting.step(still, 0.05);
    const { now } = inviting;
    if (now) times[now.id] = (times[now.id] ?? 0) + 0.05;
  }
  return times;
};

describe("things that invite a touch", () => {
  it("lie quiet at first, and the first to stir is the first in the list", () => {
    const inviting = new Inviting(THINGS, []);
    expect(inviting.now).toBeUndefined();
    while (!inviting.now) inviting.step(0, 0.05);
    expect(inviting.now.id).toBe("letter");
  });

  it("each get a turn", () => {
    expect(Object.keys(stirred(new Inviting(THINGS, []), 60)).sort()).toEqual([...THINGS].sort());
  });

  it("stir from beginning to end", () => {
    const inviting = new Inviting(THINGS, []);
    while (!inviting.now) inviting.step(0, 0.05);
    const seen: number[] = [];
    while (inviting.now) {
      seen.push(inviting.now.along);
      inviting.step(0, 0.05);
    }
    expect(seen[0]).toBeLessThan(0.1);
    expect(seen.at(-1)).toBeGreaterThan(0.9);
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
  });

  it("stir less once they have been found", () => {
    const times = stirred(new Inviting(THINGS, ["letter"]), 200);
    expect(times["letter"]!).toBeLessThan(times["book"]! * 0.6);
  });

  it("stir more rarely when all of them have been found", () => {
    const total = (times: Record<string, number>) => Object.values(times).reduce((sum, one) => sum + one, 0);
    expect(total(stirred(new Inviting(THINGS, THINGS), 200))).toBeLessThan(total(stirred(new Inviting(THINGS, []), 200)) * 0.5);
  });

  it("don't begin to stir while someone sits still", () => {
    expect(stirred(new Inviting(THINGS, []), 60, 30)).toEqual({});
  });

  it("forget their turn when one is found", () => {
    const inviting = new Inviting(THINGS, []);
    while (!inviting.now) inviting.step(0, 0.05);
    inviting.find("letter");
    expect(inviting.now).toBeUndefined();
  });
});
