import { describe, expect, it } from "vitest";
import { lampsAt, OFFERED_AT_MOST, setAfloat, type Offering } from "../src/offerings.ts";

const HOUR = 3_600_000;
const set = (master: string, at: number): Offering => ({ master, at });

describe("offerings", () => {
  it("shows a lamp's age in seconds at its own altar", () => {
    expect(lampsAt([set("a", 1000), set("b", 1000)], "a", 61_000).map((lamp) => lamp.age)).toEqual([60]);
  });
  it("gives two lamps their own places", () => {
    const [one, two] = lampsAt([set("a", 1000), set("a", 9000)], "a", 60_000);
    expect(one?.place).not.toBe(two?.place);
  });
  it("still shows it that night", () => {
    expect(lampsAt([set("a", 0)], "a", 11 * HOUR)).toHaveLength(1);
  });
  it("lets it burn out by the next day", () => {
    expect(lampsAt([set("a", 0)], "a", 13 * HOUR)).toHaveLength(0);
  });
  it("forgets burned-out lamps when a new one is set", () => {
    expect(setAfloat([set("a", 0)], "a", 20 * HOUR)).toEqual([set("a", 20 * HOUR)]);
  });
  it("keeps only the newest when there are many", () => {
    let all: Offering[] = [];
    for (let i = 0; i < 20; i += 1) all = setAfloat(all, "a", i * 1000);
    expect(lampsAt(all, "a", 20_000)).toHaveLength(OFFERED_AT_MOST);
  });
});
