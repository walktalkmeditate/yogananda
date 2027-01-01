import { describe, expect, it } from "vitest";
import { allDays, dayBeside, dayKey, dayName, dayNumber } from "../src/calendar.ts";

describe("allDays", () => {
  it("holds every date, leap day included", () => {
    expect(allDays()).toHaveLength(366);
  });
  it("runs from January 1 to December 31", () => {
    expect([allDays()[0], allDays().at(-1)]).toEqual(["01-01", "12-31"]);
  });
  it("includes February 29", () => {
    expect(allDays()).toContain("02-29");
  });
});

describe("dayKey", () => {
  it("uses the visitor's own date, not UTC", () => {
    expect(dayKey(new Date(2027, 2, 9, 23, 59))).toBe("03-09");
  });
});

describe("dayNumber", () => {
  it("goes up by one at local midnight", () => {
    const before = dayNumber(new Date(2027, 2, 13, 23, 59));
    expect(dayNumber(new Date(2027, 2, 14, 0, 0))).toBe(before + 1);
  });
  it("goes up by one across a clock change", () => {
    const before = dayNumber(new Date(2027, 2, 14, 12));
    expect(dayNumber(new Date(2027, 2, 15, 12))).toBe(before + 1);
  });
});

describe("dayName", () => {
  it("says the day as people write it", () => {
    expect(dayName("03-09")).toBe("March 9");
  });
});

describe("dayBeside", () => {
  it("gives the next day", () => {
    expect(dayBeside("02-28", 1)).toBe("02-29");
  });
  it("goes from the last day around to the first", () => {
    expect(dayBeside("12-31", 1)).toBe("01-01");
  });
  it("goes from the first day back to the last", () => {
    expect(dayBeside("01-01", -1)).toBe("12-31");
  });
});
