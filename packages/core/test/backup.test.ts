import { describe, expect, it } from "vitest";
import { backup, merged, readBackup, type Kept } from "../src/backup.ts";
import type { Saved } from "../src/saves.ts";

const saved = (text: string, on: number): Saved => ({ at: ["aoay.1946.ch12.b1.u1"], text, kind: "sentence", from: "Chapter 12", on });
const nothing: Kept = { saves: [], saints: [], finished: [] };

describe("a backup file", () => {
  it("gives back what was put in it", () => {
    const kept: Kept = { saves: [saved("One.", 5)], saints: [3, 7], finished: [1, 3, 7], place: { at: "aoay.1946.ch12.b1.u1", on: 9 } };
    expect(readBackup(backup(kept, 10))).toEqual(kept);
  });
  it("tells that a chapter is finished by its saint's lamp, if it was made before that was kept", () => {
    const { finished: _, ...before } = JSON.parse(backup({ ...nothing, saints: [3] }, 1)) as Record<string, unknown>;
    expect(readBackup(JSON.stringify(before))).toEqual({ saves: [], saints: [3], finished: [3] });
  });
  it("refuses a file that is something else", () => {
    expect([readBackup("not json"), readBackup("[]"), readBackup("{}"), readBackup("null")]).toEqual([undefined, undefined, undefined, undefined]);
  });
  it("refuses one made by a later version, which may hold what this one can't read", () => {
    expect(readBackup(backup(nothing, 1).replace('"version": 1', '"version": 2'))).toBeUndefined();
  });
  it("leaves out a save that is damaged, and keeps the others", () => {
    const file = JSON.parse(backup({ ...nothing, saves: [saved("One.", 5)] }, 1)) as { saves: unknown[] };
    file.saves.push({ text: 4 }, null);
    expect(readBackup(JSON.stringify(file))?.saves).toEqual([saved("One.", 5)]);
  });
  it("gives back a note with its sign", () => {
    const kept: Kept = { ...nothing, saves: [{ ...saved("One.", 5), note: { words: "Yes.\n\nYes.", sign: "kites", on: 6 } }] };
    expect(readBackup(backup(kept, 10))).toEqual(kept);
  });
  it("leaves out a note that is damaged, and keeps the words it was on", () => {
    const file = JSON.parse(backup({ ...nothing, saves: [saved("One.", 5)] }, 1)) as { saves: object[] };
    file.saves = [{ words: 4, on: 1 }, { words: "Yes." }, { words: "Yes.", on: 1, sign: 3 }, "Yes."].map((note, i) => ({ ...saved(`${i}.`, 5), note }));
    expect(readBackup(JSON.stringify(file))?.saves).toEqual([0, 1, 2, 3].map((i) => saved(`${i}.`, 5)));
  });
  it("cuts a note that someone made too long", () => {
    const file = backup({ ...nothing, saves: [{ ...saved("One.", 5), note: { words: "a".repeat(5000), on: 6 } }] }, 1);
    expect(readBackup(file)?.saves[0]?.note?.words).toHaveLength(600);
  });
  it("leaves out a lamp or a place that is damaged", () => {
    const file = { ...(JSON.parse(backup(nothing, 1)) as object), saints: [3, "x", 3.5], place: { at: 7 } };
    expect(readBackup(JSON.stringify(file))).toEqual({ saves: [], saints: [3], finished: [3] });
  });
});

describe("bringing a backup back", () => {
  it("adds to what is here and loses nothing", () => {
    const both = merged({ ...nothing, saves: [saved("Here.", 2)], saints: [3] }, { ...nothing, saves: [saved("There.", 4)], saints: [7, 3] });
    expect([both.saves.map(({ text }) => text), both.saints]).toEqual([["There.", "Here."], [3, 7]]);
  });
  it("doesn't save the same words twice", () => {
    expect(merged({ ...nothing, saves: [saved("One.", 2)] }, { ...nothing, saves: [saved("One.", 4)] }).saves).toHaveLength(1);
  });
  it("keeps the newer of two notes on the same words", () => {
    const noted = (words: string, on: number): Kept => ({ ...nothing, saves: [{ ...saved("One.", 2), note: { words, on } }] });
    expect(merged(noted("Older.", 5), noted("Newer.", 8)).saves).toEqual(noted("Newer.", 8).saves);
    expect(merged(noted("Newer.", 8), noted("Older.", 5)).saves).toEqual(noted("Newer.", 8).saves);
  });
  it("brings a note to words that were saved without one", () => {
    const noted: Saved = { ...saved("One.", 4), note: { words: "Yes.", sign: "kites", on: 4 } };
    expect(merged({ ...nothing, saves: [saved("One.", 2)] }, { ...nothing, saves: [noted] }).saves).toEqual([{ ...noted, on: 2 }]);
  });
  it("goes on from the place read last", () => {
    const [older, newer] = [{ at: "a", on: 1 }, { at: "b", on: 2 }];
    expect([merged({ ...nothing, place: older }, { ...nothing, place: newer }).place, merged({ ...nothing, place: newer }, { ...nothing, place: older }).place, merged(nothing, { ...nothing, place: older }).place]).toEqual([newer, newer, older]);
  });
});
