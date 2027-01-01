import { describe, expect, it } from "vitest";
import { phraseOf, RAGAS, ragaOf, songOf } from "../src/raga.ts";
import type { Sat } from "../src/sats.ts";
import { yearsOf } from "../src/sky.ts";

const DAY = 86_400_000;
const from = Date.UTC(2026, 0, 1);
const sat = (day: number, hour: number, minutes = 40, more: Partial<Sat> = {}): Sat => ({ at: from + day * DAY + hour * 3_600_000, minutes, ahead: 0, ...more });
const year = (sats: Sat[], days = 365) => yearsOf(sats, from + (days - 1) * DAY + DAY / 2, 0)[0]!;
const daily = (days: number): Sat[] => Array.from({ length: days }, (_, i) => sat(i, 6 + ((i * 7) % 5) / 10, 20 + ((i * 13) % 5) * 10));
const within = (pitch: number): number => ((pitch % 12) + 12) % 12;

describe("the raga of a sitting", () => {
  it.each([
    ["hindole", 90, 5.5],
    ["deepaka", 165, 20.5],
    ["megha", 205, 13],
    ["bhairava", 260, 9],
    ["sri", 310, 18],
    ["malkounsa", 15, 0.5],
  ] as const)("is %s at the hour and in the season that chapter 15 gives it", (id, day, hour) => {
    expect(ragaOf(sat(day, hour)).id).toBe(id);
  });

  it("changes with the season for somebody who always sits at the same hour", () => {
    expect(new Set([10, 100, 250].map((day) => ragaOf(sat(day, 6)).id)).size).toBe(3);
  });
});

describe("what the book says of each raga", () => {
  it.each(Object.values(RAGAS))("is there, with its chapter: $id", ({ says }) => {
    expect(says).toMatch(/^“.+” Chapter 15$/);
  });
});

describe("the song of one sitting", () => {
  it("has only notes of its raga, begins and ends at home, and is the same every time", () => {
    const one = sat(100, 6, 60);
    const { notes } = phraseOf(one);
    const { up, down } = ragaOf(one);
    expect(notes.every(({ pitch }) => [...up, ...down].map(within).includes(within(pitch)))).toBe(true);
    expect([notes[0]!.pitch, notes.at(-1)!.pitch]).toEqual([0, 0]);
    expect(phraseOf(one)).toEqual(phraseOf(one));
  });

  it("climbs higher and lasts longer, the longer somebody sat", () => {
    const [short, long] = [phraseOf(sat(100, 6, 10)), phraseOf(sat(100, 6, 90))];
    const top = ({ notes }: typeof short): number => Math.max(...notes.map(({ pitch }) => pitch));
    expect(top(long)).toBeGreaterThan(top(short));
    expect(long.seconds).toBeGreaterThan(short.seconds);
  });
});

describe("the song of a year", () => {
  it("is about three minutes long for a whole year, and not over in a moment for a new one", () => {
    expect(songOf(year(daily(365))).seconds).toBeGreaterThan(170);
    expect(songOf(year(daily(365))).seconds).toBeLessThan(215);
    expect(songOf(year(daily(5), 5)).seconds).toBeGreaterThan(12);
  });

  it("has a note for each sitting, in order, each on the beat of its day", () => {
    const sats = [sat(0, 6), sat(1, 6), sat(3, 6), sat(3, 20)];
    const { notes, beat, lead } = songOf(year(sats, 7));
    const own = notes.filter(({ sat: at }) => at !== undefined);
    expect(own.map(({ sat: at }) => at)).toEqual(sats.map(({ at }) => at));
    expect(own.map(({ at }) => (at - lead) / beat).map((at) => Math.round(at * 100) / 100)).toEqual([0, 1, 3, 3.5]);
  });

  it("is silent on a day without one", () => {
    const { notes, beat, lead } = songOf(year([sat(0, 6), sat(6, 6)], 7));
    expect(notes.filter(({ at, long }) => at < lead + 5 * beat && at + long > lead + 4 * beat)).toEqual([]);
  });

  it("doesn't wait through a long time away as long as that was", () => {
    const { notes, beat } = songOf(year([sat(0, 6), sat(100, 6), sat(101, 6)]));
    const [first, second] = notes;
    expect(second!.at - first!.at).toBeGreaterThan(8 * beat);
    expect(second!.at - first!.at).toBeLessThan(40 * beat);
  });

  it("keeps to the notes of whichever raga it is in", () => {
    const { notes, ragas } = songOf(year(daily(365)));
    for (const note of notes) {
      const { up, down } = RAGAS[ragas.filter(({ at }) => at <= note.at + 1e-6).at(-1)!.raga];
      expect([...up, ...down].map(within)).toContain(within(note.pitch));
    }
  });

  it("goes from note to note as a voice would, and never leaps further than an octave", () => {
    const { notes } = songOf(year(daily(365)));
    const leaps = notes.slice(1).map(({ pitch }, i) => Math.abs(pitch - notes[i]!.pitch));
    expect(Math.max(...leaps)).toBeLessThanOrEqual(12);
    expect(leaps.reduce((all, one) => all + one, 0) / leaps.length).toBeLessThan(4);
  });

  it("comes home at the end", () => {
    expect(songOf(year(daily(90), 90)).notes.at(-1)!.pitch).toBe(0);
  });

  it("rings a bell with each sitting that brought something", () => {
    const sats = daily(30);
    const { bells, notes } = songOf(year(sats, 30), [sats[4]!.at, sats[9]!.at]);
    expect(bells.map(({ at }) => at)).toEqual([4, 9].map((i) => notes[i]!.at));
  });

  it("says at any moment which day it has come to", () => {
    const song = songOf(year(daily(30), 30));
    expect(song.dayAt(song.lead)).toBe(0);
    expect(song.dayAt(song.notes[12]!.at)).toBeCloseTo(12);
  });
});

describe("somebody who flew west across midnight", () => {
  it("has a song in the order of their own days, in which each note is held for a while", () => {
    const [tokyo, honolulu] = [{ at: Date.UTC(2026, 0, 9, 22), minutes: 40, ahead: 540 }, { at: Date.UTC(2026, 0, 10, 8, 30), minutes: 40, ahead: -600 }];
    const from = Math.floor(Date.UTC(2026, 0, 1) / 86_400_000);
    const { notes } = songOf({ from, days: 365, sats: [tokyo, honolulu] });
    expect(notes.every(({ long }) => long > 0)).toBe(true);
    expect(notes.slice(0, 2).map(({ sat }) => sat)).toEqual([honolulu.at, tokyo.at]);
  });
});
