import { describe, expect, it } from "vitest";
import { allSats, ashOf, isSat, withoutSat, withSat, withWords } from "../src/sats.ts";

const morning = { at: 1000, minutes: 40, ahead: 0 };
const evening = { at: 2000, minutes: 25, ahead: 330 };

describe("the sittings somebody has sat", () => {
  it("are kept in the order they were sat", () => {
    expect(withSat([evening], morning)).toEqual([morning, evening]);
  });
  it("are kept once, however often the page hears that a stick is out", () => {
    expect(withSat([morning], morning)).toEqual([morning]);
  });
  it("don't hold one that ended within its first minute", () => {
    expect(withSat([morning], { at: 3000, minutes: 0, ahead: 0 })).toEqual([morning]);
  });
  it("come together from two devices, each once", () => {
    expect(allSats([morning], [evening, morning])).toEqual([morning, evening]);
  });
  it("keep the longer one, if two devices tell of the same", () => {
    expect(allSats([{ ...morning, minutes: 10 }], [morning])).toEqual([morning]);
  });
  it("keep what was written about them, whichever device knows of it", () => {
    const said = { ...morning, words: "Rain." };
    expect([allSats([said], [morning]), allSats([morning], [said]), allSats([{ ...said, minutes: 10 }], [morning])]).toEqual([[said], [said], [said]]);
  });
  it("can be written about, and no longer", () => {
    const written = withWords([morning, evening], 1000, " Rain. ");
    expect(written).toEqual([{ ...morning, words: "Rain." }, evening]);
    expect(withWords(written, 1000, "  ")).toEqual([morning, evening]);
  });
  it("leave their ash in the cup, which never runs over", () => {
    const many = (count: number) => Array.from({ length: count }, () => morning);
    const levels = [0, 1, 30, 365, 9000].map((count) => ashOf(many(count)));
    expect(levels[0]).toBe(0);
    expect(levels.every((level, i) => i === 0 || level > levels[i - 1]!)).toBe(true);
    expect(levels.at(-1)).toBeLessThanOrEqual(1);
  });
  it("can be taken out", () => {
    expect(withoutSat([morning, evening], 1000)).toEqual([evening]);
  });
  it("are told from anything else in a file", () => {
    const others = [{ minutes: 0 }, { at: "x" }, { minutes: undefined }, { minutes: 9000 }, { ahead: undefined }, { ahead: 9000 }, { words: 4 }, { by: 7 }, { at: 1e20 }, { at: -1e20 }, { at: Number.NaN }].map((one) => ({ ...morning, ...one }));
    expect([morning, { ...morning, words: "Rain." }].every(isSat)).toBe(true);
    expect([null, ...others].some(isSat)).toBe(false);
  });
});
