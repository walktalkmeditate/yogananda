import { describe, expect, it } from "vitest";
import { allSats, isSat, withSat } from "../src/sats.ts";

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
  it("are told from anything else in a file", () => {
    const others = [{ minutes: 0 }, { at: "x" }, { minutes: undefined }, { minutes: 9000 }, { ahead: undefined }, { ahead: 9000 }, { words: 4 }].map((one) => ({ ...morning, ...one }));
    expect([morning, { ...morning, words: "Rain." }].every(isSat)).toBe(true);
    expect([null, ...others].some(isSat)).toBe(false);
  });
});
