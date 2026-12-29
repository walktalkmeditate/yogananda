import { describe, expect, it } from "vitest";
import { asSpoken, captionOf, lineForDay, lineForMaster, lineOfTheDay, type Line } from "../src/lines.ts";

const line = (day: string, master: string): Line => ({
  day, master, kind: "quote", text: `${master} on ${day}`, source: "book", at: ["s1"],
});
const lines = [line("03-09", "a"), line("03-10", "b"), line("09-26", "a"), line("12-01", "a")];
const on = (month: number, day: number) => new Date(2027, month - 1, day, 12);

describe("lineForDay", () => {
  it("gives the line written for the date", () => {
    expect(lineForDay(lines, on(3, 10))?.text).toBe("b on 03-10");
  });
  it("gives nothing for a date without one", () => {
    expect(lineForDay(lines, on(7, 1))).toBeUndefined();
  });
});

describe("lineForMaster", () => {
  it("gives a master their own line on its date", () => {
    expect(lineForMaster(lines, "a", on(9, 26))?.day).toBe("09-26");
  });
  it("gives a different line on each of the days between", () => {
    const days = [1, 2, 3].map((d) => lineForMaster(lines, "a", on(7, d))?.day);
    expect(new Set(days).size).toBe(3);
  });
  it("starts again when a master's lines run out", () => {
    expect(lineForMaster(lines, "a", on(7, 4))).toEqual(lineForMaster(lines, "a", on(7, 1)));
  });
  it("gives nothing for a master without lines", () => {
    expect(lineForMaster(lines, "c", on(7, 1))).toBeUndefined();
  });
});

describe("captionOf", () => {
  const at = ["aoay.1946.ch35.b22.u1"];
  it("gives a quote its book and chapter", () => {
    expect(captionOf({ ...line("03-09", "a"), at }, "The Book")).toBe("The Book, chapter 35");
  });
  it("gives a verse its Gospel, chapter and verse", () => {
    expect(captionOf({ ...line("03-09", "a"), at: ["kjv.john.21.12"] }, "King James Bible")).toBe("John 21:12, King James Bible");
  });
  it("gives a page of an old printing its number", () => {
    expect(captionOf({ ...line("03-09", "a"), at: ["songs.1923.p51"] }, "Songs of the Soul")).toBe("Songs of the Soul, page 51");
  });
  it("never passes a reflection off as the book's", () => {
    expect(captionOf({ ...line("03-09", "a"), kind: "reflection", at }, "The Book")).toBe(
      "Our reflection on The Book, chapter 35",
    );
  });
});

describe("asSpoken", () => {
  const says = (text: string, kind: Line["kind"] = "quote") => asSpoken({ ...line("03-09", "a"), kind, text });
  it("puts a master's words in quotation marks", () => {
    expect(says("Come and dine.")).toBe("“Come and dine.”");
  });
  it("gives the words quoted inside them single marks", () => {
    expect(says("And whispered to me: “Hello, playmate!”")).toBe("“And whispered to me: ‘Hello, playmate!’”");
  });
  it("leaves our own words without any", () => {
    expect(says("He stayed for tea.", "reflection")).toBe("He stayed for tea.");
  });
});

describe("lineOfTheDay", () => {
  it("gives the line written for the date", () => {
    expect(lineOfTheDay(lines, on(3, 10))?.text).toBe("b on 03-10");
  });
  it("still has a line on a date without one", () => {
    expect(lineOfTheDay(lines, on(7, 1))).toBeDefined();
    expect(lineOfTheDay(lines, on(7, 1))).not.toEqual(lineOfTheDay(lines, on(7, 2)));
  });
});
