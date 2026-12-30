import { describe, expect, it } from "vitest";
import { inPieces, notesOf, pageOf, says } from "../../src/book/chapter.ts";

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

describe("a recording", () => {
  const recorded = { sentences: [["b1.u1", 0, "aa"], ["b1.u2", 2.5, "bb"]] as [string, number, string][] };
  const chapter = (...units: [id: string, hash: string][]) => ({ blocks: [{ id: "b1", type: "paragraph" as const, units: units.map(([id, hash]) => ({ id, hash, text: "" })) }] });

  it("is for the sentences it was made of", () => {
    expect(says(recorded, chapter(["b1.u1", "aa"], ["b1.u2", "bb"]))).toBe(true);
  });
  it("isn't for other words in the same place", () => {
    expect(says(recorded, chapter(["b1.u1", "aa"], ["b1.u2", "cc"]))).toBe(false);
  });
});

describe("inPieces", () => {
  it("cuts a chapter's sound into pieces that make it again", () => {
    expect(inPieces(new Uint8Array([1, 2, 3, 4, 5]), 2).map((piece) => [...piece])).toEqual([[1, 2], [3, 4], [5]]);
  });
});
