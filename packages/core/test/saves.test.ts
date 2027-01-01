import { describe, expect, it } from "vitest";
import type { Line } from "../src/lines.ts";
import { isSaved, save, sentenceToSave, toSave, unsave } from "../src/saves.ts";

const line = (words: string, at = ["aoay.1946.ch12.b1.u1"]): Line => ({
  day: "03-09",
  master: "sri-yukteswar",
  kind: "quote",
  text: words,
  source: "aoay-1946",
  at,
});

const saving = (words: string) => toSave(line(words), "Chapter 12");

describe("saves", () => {
  it("keeps the words themselves, so a save outlives its ids", () => {
    expect(save([], saving("Look fear in the face."), 5)).toEqual([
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
    const both = save(save([], saving("One."), 1), saving("Two."), 2);
    expect(both.map(({ text }) => text)).toEqual(["Two.", "One."]);
  });
  it("doesn't save the same words twice", () => {
    expect(save(save([], saving("One."), 1), saving("One."), 2)).toHaveLength(1);
  });
  it("knows what is saved", () => {
    expect(isSaved(save([], saving("One."), 1), line("One."))).toBe(true);
  });
  it("tells apart two lines cut from one sentence", () => {
    expect(isSaved(save([], saving("One."), 1), line("Two."))).toBe(false);
  });
  it("lets one go and keeps the others", () => {
    const both = save(save([], saving("One."), 1), saving("Two."), 2);
    expect(unsave(both, line("Two.")).map(({ text }) => text)).toEqual(["One."]);
  });
  it("keeps a sentence of the book as it's printed, without the marks for italics", () => {
    expect(save([], sentenceToSave({ id: "aoay.1946.ch12.b1.u1", text: "“The *guru* came." }, "Chapter 12"), 5)).toEqual([
      { at: ["aoay.1946.ch12.b1.u1"], text: "“The guru came.", kind: "sentence", from: "Chapter 12", on: 5 },
    ]);
  });
});
