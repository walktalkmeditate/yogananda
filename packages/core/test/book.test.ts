import { describe, expect, it } from "vitest";
import { inked, placeIn, plainWords, sentenceAt } from "../src/book.ts";

describe("inked", () => {
  it("leaves plain words whole", () => {
    expect(inked("No italics.")).toEqual([{ text: "No italics.", italic: false }]);
  });
  it("finds the words in italics", () => {
    expect(inked("A *guru* smiled.")).toEqual([
      { text: "A ", italic: false },
      { text: "guru", italic: true },
      { text: " smiled.", italic: false },
    ]);
  });
  it("can begin with them", () => {
    expect(inked("*Aum* sounds.")[0]).toEqual({ text: "Aum", italic: true });
  });
});

it("takes the marks for italics out of a sentence", () => {
  expect(plainWords("A *guru* smiled.")).toBe("A guru smiled.");
});

describe("placeIn", () => {
  it("knows the chapter of a sentence, and its place there", () => {
    expect(placeIn("aoay.1946.ch12.b14.u2")).toEqual({ chapter: 12, anchor: "b14.u2" });
  });
  it("knows the place of a footnote", () => {
    expect(placeIn("aoay.1946.ch01.b73.note")).toEqual({ chapter: 1, anchor: "b73.note" });
  });
  it("finds none for a verse or a page of another book", () => {
    expect([placeIn("kjv.john.21.12"), placeIn("songs.1923.p51")]).toEqual([undefined, undefined]);
  });
});

describe("sentenceAt", () => {
  const starts = [4, 9.5, 12];
  it("is none before the first begins", () => {
    expect(sentenceAt(starts, 3.9)).toBe(-1);
  });
  it("is the one that began last", () => {
    expect([4, 9.4, 9.5, 11].map((seconds) => sentenceAt(starts, seconds))).toEqual([0, 0, 1, 1]);
  });
  it("stays the last one to the end", () => {
    expect(sentenceAt(starts, 500)).toBe(2);
  });
});
