import { describe, expect, it } from "vitest";
import { NOTE, noteOn, reach, tidy, write } from "../src/notes.ts";
import { save, type Saved } from "../src/saves.ts";

const sentence = (n: number, text = `Sentence ${n}.`): Omit<Saved, "on"> => ({ at: [`aoay.1946.ch12.b1.u${n}`], text, kind: "sentence", from: "Chapter 12" });
const words = "It taught me patience.";

describe("a note", () => {
  it("saves the words it is about, if they weren't", () => {
    expect(write([], sentence(1), { words, sign: "kites" }, 7)).toEqual([{ ...sentence(1), on: 7, note: { words, sign: "kites", on: 7 } }]);
  });
  it("leaves a save where it is among the others", () => {
    const saves = save(save([], sentence(1), 1), sentence(2), 2);
    const all = write(saves, sentence(1), { words }, 9);
    expect(all.map(({ at, on }) => [at[0]!.at(-1), on])).toEqual([["2", 2], ["1", 1]]);
    expect(noteOn(all, sentence(1))?.words).toBe(words);
  });
  it("is changed, not written twice", () => {
    const all = write(write([], sentence(1), { words }, 1), sentence(1), { words: "And hope.", sign: "door" }, 2);
    expect(all).toHaveLength(1);
    expect(noteOn(all, sentence(1))).toEqual({ words: "And hope.", sign: "door", on: 2 });
  });
  it("without words is taken away, and the save stays", () => {
    const all = write(write([], sentence(1), { words }, 1), sentence(1), { words: "  \n " }, 2);
    expect(all).toEqual([{ ...sentence(1), on: 1 }]);
  });
  it("can come to be about more sentences, and is still one note", () => {
    const both = reach([sentence(1), sentence(2)]);
    const all = write(write([], sentence(1), { words }, 1), both, { words }, 2, sentence(1));
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ at: both.at, text: "Sentence 1. Sentence 2.", on: 1 });
  });
  it("never takes the place of another note", () => {
    const both = reach([sentence(1), sentence(2)]);
    const two = write(write([], sentence(1), { words }, 1), both, { words: "Another." }, 2);
    expect(write(two, both, { words }, 3, sentence(1))).toEqual(two);
  });
  it("takes the place of a save of just those sentences", () => {
    const both = reach([sentence(1), sentence(2)]);
    const all = write(save(write([], sentence(1), { words }, 1), both, 3), both, { words }, 4, sentence(1));
    expect(all).toHaveLength(1);
  });
});

describe("the sentences a note is about", () => {
  it("are read as one", () => {
    expect(reach([1, 2, 3].map((n) => sentence(n)))).toEqual({ ...sentence(1), at: [1, 2, 3].map((n) => `aoay.1946.ch12.b1.u${n}`), text: "Sentence 1. Sentence 2. Sentence 3." });
  });
  it("are at most six", () => {
    expect(reach([1, 2, 3, 4, 5, 6, 7].map((n) => sentence(n))).at).toHaveLength(NOTE.sentences);
  });
});

describe("what a reader typed", () => {
  it("loses only stray space at its ends and more than one empty line", () => {
    expect(tidy("  One.\r\n\r\n\r\n\r\nTwo.  ")).toBe("One.\n\nTwo.");
  });
  it("is cut at its longest, and never through the middle of a letter", () => {
    const long = `${"a".repeat(NOTE.longest - 1)}🪔 and more`;
    expect(tidy(long)).toBe("a".repeat(NOTE.longest - 1));
  });
});
