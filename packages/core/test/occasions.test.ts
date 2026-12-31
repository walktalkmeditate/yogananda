import { describe, expect, it } from "vitest";
import { moonPhase } from "../src/moon.ts";
import { occasionAt } from "../src/occasions.ts";

const at = (year: number, month: number, day: number, hour = 21) => new Date(year, month - 1, day, hour);
const MASTERS = ["jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];

describe("a master's own day", () => {
  it.each([
    [1, 5, "yogananda", "yogananda-birthday"],
    [3, 7, "yogananda", "yogananda-passing"],
    [3, 9, "sri-yukteswar", "sri-yukteswar-passing"],
    [5, 10, "sri-yukteswar", "sri-yukteswar-birthday"],
    [7, 25, "babaji", "babaji-day"],
    [9, 26, "lahiri-mahasaya", "lahiri-mahasaya-passing"],
    [9, 30, "lahiri-mahasaya", "lahiri-mahasaya-birthday"],
    [12, 25, "jesus", "christmas"],
  ])("is kept on %i/%i before %s", (month, day, master, id) => {
    expect(occasionAt(master, at(2027, month, day))?.id).toBe(id);
  });
  it("is kept on the altar of five too", () => {
    expect(occasionAt("altar", at(2027, 5, 10))?.id).toBe("sri-yukteswar-birthday");
  });
  it("isn't kept before the others", () => {
    expect(occasionAt("babaji", at(2027, 5, 10))).toBeUndefined();
  });
  it("begins at midnight, and its night lasts until the altar's next morning", () => {
    const seen = [[24, 23], [25, 0], [25, 23], [26, 3], [26, 5]].map(([day, hour]) => occasionAt("jesus", at(2027, 12, day!, hour))?.id);
    expect(seen).toEqual([undefined, "christmas", "christmas", "christmas", undefined]);
  });
});

describe("Guru Purnima", () => {
  it.each([[2024, 21], [2025, 10], [2026, 29], [2027, 18], [2028, 6], [2029, 25], [2030, 15]])("is in %i on July %i", (year, day) => {
    const found = Array.from({ length: 31 }, (_, i) => i + 1).filter((d) => occasionAt("altar", at(year, 7, d))?.id === "guru-purnima");
    expect(found).toEqual([day]);
  });
  it("is kept before every master", () => {
    expect(MASTERS.map((master) => occasionAt(master, at(2027, 7, 18))?.id)).toEqual(MASTERS.map(() => "guru-purnima"));
  });
});

describe("the full moon", () => {
  const nights = Array.from({ length: 365 }, (_, i) => new Date(2027, 0, 1 + i, 21));
  const full = nights.filter((night) => occasionAt("within", night)?.id === "full-moon");
  it("is kept on one night of each of its months", () => {
    const apart = full.slice(1).map((night, i) => Math.round((night.getTime() - full[i]!.getTime()) / 86_400_000));
    expect(full.length).toBeGreaterThanOrEqual(12);
    expect(apart.every((days) => days === 29 || days === 30)).toBe(true);
  });
  it("is kept on the night when it is fullest", () => {
    const off = full.map((night) => Math.abs(moonPhase(new Date(night.getFullYear(), night.getMonth(), night.getDate() + 1)) - 0.5));
    expect(Math.max(...off)).toBeLessThan(0.021);
  });
  it("lasts until morning", () => {
    const { [0]: night } = full;
    expect(occasionAt("altar", new Date(night!.getTime() + 6 * 3_600_000))?.id).toBe("full-moon");
  });
  it("gives way to a master's own day", () => {
    const both = Array.from({ length: 40 }, (_, i) => at(2027 + i, 12, 25)).find((night) => occasionAt("babaji", night)?.id === "full-moon")!;
    expect([occasionAt("jesus", both)?.id, occasionAt("altar", both)?.id]).toEqual(["christmas", "christmas"]);
  });
});

describe("what an altar wears", () => {
  it("is gold for a birthday, its own for Christmas, and white for a passing and for the full moon", () => {
    const worn = [occasionAt("yogananda", at(2027, 1, 5)), occasionAt("jesus", at(2027, 12, 25)), occasionAt("yogananda", at(2027, 3, 7))].map((one) => one?.wears);
    expect(worn).toEqual(["gold", "christmas", "white"]);
  });
  it("is what it always is on an ordinary day", () => {
    expect(occasionAt("altar", at(2027, 5, 4))).toBeUndefined();
  });
});
