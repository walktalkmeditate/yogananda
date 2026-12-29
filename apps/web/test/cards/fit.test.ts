import { describe, expect, it } from "vitest";
import { textSizeFor } from "../../src/cards/fit";

const room = { width: 610, height: 430 };

describe("textSizeFor", () => {
  it("sets a short line at the largest size", () => {
    expect(textSizeFor("“Peace be unto you.”", room)).toBe(60);
  });
  it("sets a longer line smaller", () => {
    expect(textSizeFor("word ".repeat(40), room)).toBeLessThan(textSizeFor("word ".repeat(12), room));
  });
  it("counts every row of a verse", () => {
    expect(textSizeFor("a\n".repeat(9), room)).toBeLessThan(60);
  });
  it("never goes smaller than can be read in a chat", () => {
    expect(textSizeFor("word ".repeat(400), room)).toBe(26);
  });
});
