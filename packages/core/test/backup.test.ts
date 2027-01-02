import { describe, expect, it } from "vitest";
import { backup, isCopyDue, merged, readBackup, type Kept } from "../src/backup.ts";
import type { Saved } from "../src/saves.ts";

const saved = (text: string, on: number): Saved => ({ at: ["aoay.1946.ch12.b1.u1"], text, kind: "sentence", from: "Chapter 12", on });
const nothing: Kept = { saves: [], saints: [], finished: [], sats: [], settings: {} };

describe("a backup file", () => {
  it("gives back what was put in it", () => {
    const kept: Kept = {
      saves: [saved("One.", 5)],
      saints: [3, 7],
      finished: [1, 3, 7],
      place: { at: "aoay.1946.ch12.b1.u1", on: 9 },
      sats: [{ at: 4, minutes: 40, ahead: 0 }],
      settings: { speed: 1.5, sideways: true, sit: { minutes: 40, first: "temple", between: 1, through: "burma", last: "yoga" } },
    };
    expect(readBackup(backup(kept, 10))).toEqual(kept);
  });
  it("tells that a chapter is finished by its saint's lamp, if it was made before that was kept", () => {
    const { finished: _, ...before } = JSON.parse(backup({ ...nothing, saints: [3] }, 1)) as Record<string, unknown>;
    expect(readBackup(JSON.stringify(before))).toEqual({ ...nothing, saints: [3], finished: [3] });
  });
  it("is read as well if it was made before sittings and settings were kept", () => {
    const { sats: _, settings: __, ...before } = JSON.parse(backup(nothing, 1)) as Record<string, unknown>;
    expect(readBackup(JSON.stringify(before))).toEqual(nothing);
  });
  it("leaves out a sitting or a setting that is damaged, and one it doesn't know", () => {
    const file = { ...(JSON.parse(backup(nothing, 1)) as object), sats: [{ at: 4, minutes: 40, ahead: 0 }, { at: 4 }, 7], settings: { speed: "fast", sideways: true, wallpaper: "x", behind: { on: 1 } } };
    expect(readBackup(JSON.stringify(file))).toEqual({ ...nothing, sats: [{ at: 4, minutes: 40, ahead: 0 }], settings: { sideways: true } });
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
    expect(readBackup(JSON.stringify(file))).toEqual({ ...nothing, saints: [3], finished: [3] });
  });
});

describe("a copy that is due", () => {
  const DAY = 86_400_000;
  const sat = (at: number) => ({ at, minutes: 40, ahead: 0 });
  const many = (count: number, from = 1) => Array.from({ length: count }, (_, i) => sat(from + i));
  const copied = { at: 5 * DAY, saints: 2 };
  it("isn't, for the first few things", () => {
    expect([0, 1, 6, 7].map((count) => isCopyDue({ ...nothing, sats: many(count) }, undefined, 0))).toEqual([false, false, false, true]);
  });
  it("is, once there is much that the last one doesn't have", () => {
    const here = { ...nothing, saints: [3, 7, 9], saves: [saved("One.", 6 * DAY), saved("Two.", 4 * DAY)] };
    expect([4, 5].map((count) => isCopyDue({ ...here, sats: [...many(20), ...many(count, 6 * DAY)] }, copied, 7 * DAY))).toEqual([false, true]);
  });
  it("is, even if as much was taken away since", () => {
    expect(isCopyDue({ ...nothing, sats: many(9, 6 * DAY) }, { at: 5 * DAY, saints: 12 }, 7 * DAY)).toBe(true);
  });
  it("is after a month, if anything is new", () => {
    expect([4, 6].map((day) => isCopyDue({ ...nothing, sats: [sat(day * DAY)] }, copied, 36 * DAY))).toEqual([false, true]);
  });
  it("has a sitting that was over when it was made", () => {
    expect(isCopyDue({ ...nothing, sats: [sat(5 * DAY - 41 * 60_000)] }, copied, 36 * DAY)).toBe(false);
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
  it("adds its sittings to the ones here", () => {
    const [here, there] = [{ at: 4, minutes: 40, ahead: 0 }, { at: 9, minutes: 25, ahead: 0 }];
    expect(merged({ ...nothing, sats: [here] }, { ...nothing, sats: [there, here] }).sats).toEqual([here, there]);
  });
  it("takes no half beads", () => {
    const settings = { mala: { day: "2027-01-01", pulls: 1.5 } };
    expect(readBackup(JSON.stringify({ ...(JSON.parse(backup(nothing, 1)) as object), settings }))?.settings).toEqual({});
  });
  it("keeps the round on the mala that has come further", () => {
    const round = (day: string, pulls: number) => ({ ...nothing, settings: { mala: { day, pulls } } });
    const [before, now, more] = [round("2027-01-01", 90), round("2027-01-02", 12), round("2027-01-02", 40)];
    expect([merged(now, before), merged(before, now), merged(more, now), merged(nothing, now)].map(({ settings }) => settings.mala?.pulls)).toEqual([12, 12, 40, 12]);
  });
  it("keeps the flower in the book that was given last", () => {
    const given = (pressed: string) => ({ ...nothing, settings: { pressed } });
    const [before, now] = [given("2026-12-30"), given("2027-01-01")];
    expect([merged(now, before), merged(before, now), merged(nothing, before)].map(({ settings }) => settings.pressed)).toEqual(["2027-01-01", "2027-01-01", "2026-12-30"]);
  });
  it("has no flower of a day that never was", () => {
    const read = (pressed: string) => readBackup(JSON.stringify({ ...(JSON.parse(backup(nothing, 1)) as object), settings: { pressed } }))?.settings.pressed;
    expect([read("2027-01-01"), read("2027-13-41"), read("yesterday")]).toEqual(["2027-01-01", undefined, undefined]);
  });
  it("takes its settings, and leaves alone what it says nothing about", () => {
    expect(merged({ ...nothing, settings: { speed: 1, sideways: true } }, { ...nothing, settings: { speed: 1.5 } }).settings).toEqual({ speed: 1.5, sideways: true });
  });
});
