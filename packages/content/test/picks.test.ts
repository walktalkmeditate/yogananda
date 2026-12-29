import { describe, expect, it } from "vitest";
import { type Candidate, idOf, isLit, NO_PICKS, withPick } from "../src/pick/picks.ts";

const candidate = (id: string, lit: boolean): Candidate => ({
  id, lit, master: "babaji", kind: "quote", source: "book", at: ["s1"], text: id, theme: "love",
});
const lines = [candidate("one", true), candidate("two", false)];
const lit = (picks = NO_PICKS) => lines.filter((line) => isLit(line, picks)).map((line) => line.id);

describe("picking the lines of the year", () => {
  it("starts from the suggestion", () => {
    expect(lit()).toEqual(["one"]);
  });
  it("lets the author's choice win over the suggestion", () => {
    const picks = withPick(withPick(NO_PICKS, { id: "one", lit: false }, lines), { id: "two", lit: true }, lines);
    expect(lit(picks)).toEqual(["two"]);
  });
  it("keeps a note beside the choice", () => {
    const picks = withPick(withPick(NO_PICKS, { id: "one", lit: false }, lines), { id: "one", note: "Too long" }, lines);
    expect(picks.one).toEqual({ lit: false, note: "Too long" });
  });
  it("keeps the author's own words about a master", () => {
    expect(withPick(NO_PICKS, { id: "master:babaji", note: "The one about the tree" }, lines)["master:babaji"]?.note).toBe(
      "The one about the tree",
    );
  });
  it("refuses a line it doesn't know", () => {
    expect(() => withPick(NO_PICKS, { id: "three", lit: true }, lines)).toThrow("three");
  });
  it("refuses a choice that is neither lit nor out", () => {
    expect(() => withPick(NO_PICKS, { id: "one", lit: "yes" }, lines)).toThrow("lit");
  });
});

describe("idOf", () => {
  it("stays the same when only the punctuation changes, so a choice outlives a correction", () => {
    expect(idOf("babaji", "Come, and dine!")).toBe(idOf("babaji", "Come and dine."));
  });
  it("differs from master to master", () => {
    expect(idOf("babaji", "Come")).not.toBe(idOf("jesus", "Come"));
  });
});
