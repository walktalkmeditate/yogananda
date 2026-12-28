import { describe, expect, it } from "vitest";
import { occasionOn } from "../src/occasions.ts";

const at = (year: number, month: number, day: number) => new Date(year, month - 1, day, 21);

describe("occasionOn", () => {
  it("keeps the day Lahiri Mahasaya died at his altar alone", () => {
    expect(occasionOn(at(2027, 9, 26))?.masters).toEqual(["lahiri-mahasaya"]);
  });
  it("keeps Christmas at Jesus's altar", () => {
    expect(occasionOn(at(2027, 12, 25))?.masters).toEqual(["jesus"]);
  });
  it.each([[2024, 21], [2025, 10], [2026, 29], [2027, 18], [2028, 6], [2029, 25], [2030, 15]])(
    "finds Guru Purnima in %i on July %i",
    (year, day) => {
      const found = Array.from({ length: 31 }, (_, i) => i + 1).filter(
        (d) => occasionOn(at(year, 7, d))?.id === "guru-purnima",
      );
      expect(found).toEqual([day]);
    },
  );
  it("lights every altar on Guru Purnima", () => {
    expect(occasionOn(at(2027, 7, 18))?.masters).toHaveLength(5);
  });
  it("leaves an ordinary night alone", () => {
    expect(occasionOn(at(2027, 5, 4))).toBeUndefined();
  });
});
