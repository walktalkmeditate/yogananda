import { phraseOf, type Sat, songOf, yearsOf } from "@yogananda/core";
import { describe, expect, it } from "vitest";
import { played, type Stroke } from "../../src/sound/played.ts";

const at = Date.UTC(2026, 3, 12, 5, 30);
const sat = (some: Partial<Sat> = {}): Sat => ({ at, minutes: 40, ahead: 0, ...some });
const tone = (some: object = {}) => ({ at: 0, long: 1, pitch: 0, loud: 1, ...some });
const one = (...notes: ReturnType<typeof tone>[]): Stroke[] => played({ seconds: 4, notes }).strokes.filter(({ isTune }) => isTune);
const pitchOf = ({ note, rate }: Stroke, i: number): number => Number(note.split("-")[1]) + 12 * Math.log2(rate.at(i)!);

describe("a note", () => {
  it("is a recording near it, brought to its pitch", () => {
    for (const pitch of [-12, -5, 0, 7, 16]) {
      const [stroke] = one(tone({ pitch }));
      expect(pitchOf(stroke!, 0)).toBeCloseTo(62 + pitch, 1);
      expect(Math.abs(Number(stroke!.note.split("-")[1]) - 62 - pitch)).toBeLessThanOrEqual(10);
    }
  });
  it("slides from the one before it, and arrives", () => {
    const stroke = one(tone(), tone({ at: 1, pitch: 4, from: 0 }))[1]!;
    expect(pitchOf(stroke, 0)).toBeCloseTo(62, 1);
    expect(pitchOf(stroke, 45)).toBeCloseTo(66, 1);
  });
  it("is swung around its pitch, if its raga does that", () => {
    const stroke = one(tone({ sways: true, long: 2 }))[0]!;
    const all = [...stroke.rate.keys()].map((i) => pitchOf(stroke, i) - 62);
    expect(Math.max(...all)).toBeGreaterThan(0.35);
    expect(Math.min(...all)).toBeLessThan(-0.35);
  });
  it("begins and ends in silence", () => {
    const { loud } = one(tone())[0]!;
    expect(loud[0]).toBe(0);
    expect(Math.max(...loud)).toBeGreaterThan(0.5);
    expect(loud.at(-1)).toBeCloseTo(0);
  });
  it("goes on for as long as it is held, longer than any recording", () => {
    const strokes = one(tone({ long: 14 }));
    expect(strokes.length).toBeGreaterThan(2);
    strokes.slice(1).forEach((stroke, i) => expect(stroke.at).toBeLessThan(strokes[i]!.at + strokes[i]!.long));
    const last = strokes.at(-1)!;
    expect(last.at + last.long).toBeGreaterThan(strokes[0]!.at + 14);
  });
});

describe("a song", () => {
  const notesIn = (by?: string): string[] => [...new Set(one(tone(by ? { by } : {})).map(({ note }) => note.split("-")[0]!))];
  it("has an instrument for each master's altar", () => {
    expect(notesIn()).toEqual(["flute"]);
    expect(notesIn("jesus")).toEqual(["harp"]);
    expect(notesIn("lahiri-mahasaya")).toEqual(["viola"]);
    expect(notesIn("sri-yukteswar")).toEqual(["cello"]);
    expect(notesIn("yogananda").sort()).toEqual(["flute", "viola"]);
  });
  it("is played on the flute for an altar that it doesn't know", () => {
    expect(notesIn("krishna")).toEqual(["flute"]);
  });
  it("of one sitting waits for the drone, and strikes its home note as it begins", () => {
    const { begins, strokes } = played(phraseOf(sat()));
    expect(begins).toBeGreaterThan(1);
    expect(strokes.filter(({ note }) => note.startsWith("harp")).map(({ at }) => Math.round(at - begins))).toEqual([0, 0, 0]);
  });
  it("of a year strikes it with each week, and rings where something came back", () => {
    const year = yearsOf([sat(), sat({ at: at + 8 * 86_400_000 })], at + 30 * 86_400_000, 0)[0]!;
    const song = songOf(year, [at]);
    const { begins, strokes, seconds } = played(song);
    expect(begins).toBe(0);
    expect(strokes.filter(({ note }) => note.startsWith("harp"))).toHaveLength(3 * song.weeks.length);
    expect(strokes.filter(({ note }) => note.startsWith("bell")).map(({ at }) => at)).toEqual([song.bells[0]!.at]);
    expect(strokes.every(({ at }, i) => i === 0 || at >= strokes[i - 1]!.at)).toBe(true);
    expect(seconds).toBeGreaterThanOrEqual(song.seconds);
  });
});
