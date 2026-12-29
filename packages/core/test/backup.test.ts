import { describe, expect, it } from "vitest";
import { backup, merged, readBackup, type Kept } from "../src/backup.ts";
import type { Saved } from "../src/saves.ts";

const saved = (text: string, on: number): Saved => ({ at: ["aoay.1946.ch12.b1.u1"], text, kind: "sentence", from: "Chapter 12", on });
const nothing: Kept = { saves: [], saints: [] };

describe("a backup file", () => {
  it("gives back what was put in it", () => {
    const kept: Kept = { saves: [saved("One.", 5)], saints: [3, 7], place: { at: "aoay.1946.ch12.b1.u1", on: 9 } };
    expect(readBackup(backup(kept, 10))).toEqual(kept);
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
  it("leaves out a lamp or a place that is damaged", () => {
    const file = { ...(JSON.parse(backup(nothing, 1)) as object), saints: [3, "x", 3.5], place: { at: 7 } };
    expect(readBackup(JSON.stringify(file))).toEqual({ saves: [], saints: [3] });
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
  it("goes on from the place read last", () => {
    const [older, newer] = [{ at: "a", on: 1 }, { at: "b", on: 2 }];
    expect([merged({ ...nothing, place: older }, { ...nothing, place: newer }).place, merged({ ...nothing, place: newer }, { ...nothing, place: older }).place, merged(nothing, { ...nothing, place: older }).place]).toEqual([newer, newer, older]);
  });
});
