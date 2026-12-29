import { describe, expect, it } from "vitest";
import { notesOf, pageOf } from "../../src/book/chapter.ts";

describe("pageOf", () => {
  it("opens the book at a sentence", () => {
    expect(pageOf("aoay.1946.ch43.b84.u1")).toBe("/book/43/#b84.u1");
  });
  it("has no page for another source", () => {
    expect(pageOf("kjv.john.21.12")).toBeUndefined();
  });
});

describe("notesOf", () => {
  it("gives a note without the book's number for it", () => {
    expect(notesOf("1-5: The second caste.")).toEqual([["The second caste."]]);
  });
  it("tells two notes apart, and the paragraphs of one", () => {
    expect(notesOf("4-7: The seat.\nMore of it.\n\n4-8: The hero.")).toEqual([["The seat.", "More of it."], ["The hero."]]);
  });
});
