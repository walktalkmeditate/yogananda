import { describe, expect, it } from "vitest";
import type { Line } from "../src/lines.ts";
import { isSaved, save, unsave } from "../src/saves.ts";

const line = (words: string, at = ["aoay.1946.ch12.b1.u1"]): Line => ({
  day: "03-09",
  master: "sri-yukteswar",
  kind: "quote",
  text: words,
  source: "aoay-1946",
  at,
});

describe("saves", () => {
  it("keeps the words themselves, so a save outlives its ids", () => {
    expect(save([], line("Look fear in the face."), "Chapter 12", 5)).toEqual([
      {
        at: ["aoay.1946.ch12.b1.u1"],
        text: "Look fear in the face.",
        master: "sri-yukteswar",
        kind: "quote",
        from: "Chapter 12",
        day: "03-09",
        on: 5,
      },
    ]);
  });
  it("puts the newest first", () => {
    const both = save(save([], line("One."), "", 1), line("Two."), "", 2);
    expect(both.map(({ text }) => text)).toEqual(["Two.", "One."]);
  });
  it("doesn't save the same words twice", () => {
    expect(save(save([], line("One."), "", 1), line("One."), "", 2)).toHaveLength(1);
  });
  it("knows what is saved", () => {
    expect(isSaved(save([], line("One."), "", 1), line("One."))).toBe(true);
  });
  it("tells apart two lines cut from one sentence", () => {
    expect(isSaved(save([], line("One."), "", 1), line("Two."))).toBe(false);
  });
  it("lets one go and keeps the others", () => {
    const both = save(save([], line("One."), "", 1), line("Two."), "", 2);
    expect(unsave(both, line("Two.")).map(({ text }) => text)).toEqual(["One."]);
  });
});
