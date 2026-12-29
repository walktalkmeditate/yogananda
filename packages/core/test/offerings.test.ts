import { describe, expect, it } from "vitest";
import { lampsAt, OFFERED_AT_MOST, setLamp, type Offering } from "../src/offerings.ts";

const HOUR = 3_600_000;
const lamp = (master: string, at: number, slot = 0): Offering => ({ master, at, slot });
const setMany = (many: number, master = "a") => {
  let all: Offering[] = [];
  for (let i = 0; i < many; i += 1) all = setLamp(all, master, i * 1000);
  return all;
};

describe("offerings", () => {
  it("shows a lamp's age in seconds at its own altar", () => {
    expect(lampsAt([lamp("a", 1000), lamp("b", 1000)], "a", 61_000).map(({ age }) => age)).toEqual([60]);
  });
  it("remembers where a lamp was let go", () => {
    expect(lampsAt(setLamp([], "a", 0, [1.5, 0.2]), "a", 1000)[0]?.where).toEqual([1.5, 0.2]);
  });
  it("gives each lamp at an altar a place of its own", () => {
    const slots = lampsAt(setMany(OFFERED_AT_MOST), "a", 20_000).map(({ slot }) => slot);
    expect(new Set(slots).size).toBe(OFFERED_AT_MOST);
  });
  it("still shows it that night", () => {
    expect(lampsAt([lamp("a", 0)], "a", 11 * HOUR)).toHaveLength(1);
  });
  it("lets it burn out by the next day", () => {
    expect(lampsAt([lamp("a", 0)], "a", 13 * HOUR)).toHaveLength(0);
  });
  it("forgets burned-out lamps when a new one is set", () => {
    expect(setLamp([lamp("a", 0)], "a", 20 * HOUR)).toEqual([lamp("a", 20 * HOUR)]);
  });
  it("gives a new lamp a burned-out lamp's place, and leaves the others where they are", () => {
    const all = setLamp([lamp("a", 0, 0), lamp("a", 10 * HOUR, 1)], "a", 13 * HOUR);
    expect(all.map(({ slot }) => slot)).toEqual([1, 0]);
  });
  it("makes room on a full altar by letting the oldest go", () => {
    const full = setMany(OFFERED_AT_MOST);
    const after = setLamp(full, "a", HOUR);
    expect(after).toHaveLength(OFFERED_AT_MOST);
    expect(after).not.toContain(full[0]);
    expect(after.at(-1)?.slot).toBe(full[0]?.slot);
  });
  it("counts each altar by itself", () => {
    const after = setLamp(setMany(OFFERED_AT_MOST), "b", HOUR);
    expect(after).toHaveLength(OFFERED_AT_MOST + 1);
  });
});
