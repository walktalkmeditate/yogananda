import { describe, expect, it } from "vitest";
import { comings, type Life } from "../src/coming.ts";
import type { Sat } from "../src/sats.ts";
import { placeOfZone } from "../src/zones.ts";

const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000];
/** A Monday. */
const MONDAY = Date.UTC(2026, 4, 4);
/** By a clock that shows UTC, on this many days after that Monday, at this hour. */
const on = (day: number, hour: number): number => MONDAY + day * DAY + hour * HOUR;
const sat = (day: number, hour: number, ahead = 0): Sat => ({ at: on(day, hour) - ahead * MINUTE, minutes: 20, ahead });
const isWeekend = (day: number): boolean => day % 7 > 4;
const life = (some: Partial<Life>): Life => ({ sats: [], now: on(28, 12), ahead: () => 0, ...some });
const days = (many: number): number[] => Array.from({ length: many }, (_, i) => i);
const clock = (minute: number): string => `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, "0")}`;
const first = (some: Partial<Life>, many = 7): string[] => comings(life(some)).slice(0, many).map(({ day, minute }) => `${day} ${clock(minute)}`);

describe("somebody who sits at six on weekdays, and late on weekends", () => {
  const sats = days(28).map((day) => sat(day, isWeekend(day) ? 9 : 6 + (day % 3) * 0.05));
  it("has the line a few minutes before each", () => {
    expect(first({ sats })).toEqual(["2026-06-02 5:55", "2026-06-03 5:55", "2026-06-04 5:55", "2026-06-05 5:55", "2026-06-06 8:55", "2026-06-07 8:55", "2026-06-08 5:55"]);
  });
  it("has it before the first of two sittings in a day", () => {
    expect(first({ sats: [...sats, ...days(28).map((day) => sat(day, 21))] }, 1)).toEqual(["2026-06-02 5:55"]);
  });
  it("has it at the new time, two weeks after sitting at another", () => {
    const later = days(28).map((day) => sat(day, isWeekend(day) ? 9 : day < 14 ? 6 : 19));
    expect(first({ sats: later }, 1)).toEqual(["2026-06-02 18:55"]);
  });
  it("isn't told of a time that some days happen to share", () => {
    const anyTime = days(28).map((day) => sat(day, 4 + ((day * 7) % 18)));
    expect(first({ sats: anyTime, place: placeOfZone("Europe/London") }, 1)).toEqual(["2026-06-02 6:00"]);
  });
});

describe("somebody who never lit the incense", () => {
  it("has the line at sunrise where they are", () => {
    const [first] = comings(life({ now: Date.UTC(2026, 11, 20, 12), ahead: () => 330, place: placeOfZone("Asia/Kolkata") }));
    expect(first!.day).toBe("2026-12-21");
    expect(first!.minute).toBeGreaterThan(6 * 60 + 5);
    expect(first!.minute).toBeLessThan(6 * 60 + 20);
  });
  it("isn't woken by an early sun, nor kept waiting for a late one", () => {
    const at = (now: number) => clock(comings(life({ now, ahead: () => 60, place: placeOfZone("Europe/Oslo") }))[0]!.minute);
    expect(at(Date.UTC(2026, 5, 20, 12))).toBe("6:00");
    expect(at(Date.UTC(2026, 11, 20, 12))).toBe("9:00");
  });
  it("has it in the morning where nobody knows the place", () => {
    expect(first({}, 1)).toEqual(["2026-06-02 7:00"]);
  });
});

describe("somebody who sits before dawn in Kolkata, and then flies to Chicago", () => {
  const sats = days(28).map((day) => sat(day, day % 2 ? 3.75 : 4.05, 330));
  it("has the line by the clock where they are", () => {
    expect(first({ sats, now: on(28, 18), ahead: () => -300 }, 2)).toEqual(["2026-06-02 3:40", "2026-06-03 3:40"]);
  });
  it("counts an evening as the day before, and has the next morning's line", () => {
    expect(first({ sats, now: on(28, 23) }, 1)).toEqual(["2026-06-02 3:40"]);
    expect(first({ sats, now: on(29, 1) }, 1)).toEqual(["2026-06-02 3:40"]);
  });
  it("has none on a day when they have been at the altar", () => {
    expect(first({ sats, now: on(29, 3) }, 1)).toEqual(["2026-06-03 3:40"]);
  });
});

describe("the lines to come", () => {
  it("never come while incense burns", () => {
    expect(first({ now: on(28, 23), until: on(29, 8) }, 1)).toEqual(["2026-06-03 7:00"]);
  });
  it("come without a sound after five that nobody followed", () => {
    expect(comings(life({})).slice(0, 7).map(({ isQuiet }) => isQuiet)).toEqual([false, false, false, false, false, true, true]);
  });
  it("are as many as a phone takes, one for each day", () => {
    const all = comings(life({}));
    expect(all).toHaveLength(60);
    expect(new Set(all.map(({ day }) => day)).size).toBe(60);
  });
});
