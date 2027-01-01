import { describe, expect, it } from "vitest";
import { PRASAD, PRASAD_NAMES, prasadOf } from "../src/prasad.ts";
import type { Sat } from "../src/sats.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** By a clock that shows UTC, on this many days after the first of May, at this hour. */
const on = (day: number, hour: number): number => Date.UTC(2026, 4, 1) + day * DAY + hour * HOUR;
const sat = (day: number, hour: number, minutes = 20, more: Partial<Sat> = {}): Sat => ({ at: on(day, hour), minutes, ahead: 0, ...more });
const here = (sats: Sat[], day: number, hour = 12) => prasadOf(sats, on(day, hour), 0);

describe("what comes back from sitting", () => {
  it("is nothing for somebody who never sat", () => {
    expect(here([], 10)).toEqual({ lies: {}, grown: 0, beads: 0, petals: 0 });
  });

  it("lies there in the morning after, and not the same night", () => {
    const sats = [sat(0, 20)];
    expect(here(sats, 0, 23).lies.mustard).toBeUndefined();
    expect(here(sats, 1, 3).lies.mustard).toBeUndefined();
    expect(here(sats, 1, 4).lies.mustard).toEqual([on(0, 20)]);
  });

  it("goes by the clock where somebody is", () => {
    expect(prasadOf([{ ...sat(0, 20), ahead: 330 }], on(0, 22) + HOUR / 2, 330).lies.mustard).toBeDefined();
    expect(prasadOf([{ ...sat(0, 20), ahead: 330 }], on(0, 22) + HOUR / 2, 0).lies.mustard).toBeUndefined();
  });

  it("is a grain of the golden palace after 33 minutes", () => {
    expect(here([sat(0, 9, 32)], 5).lies.grain).toBeUndefined();
    expect(here([sat(0, 9, 32), sat(1, 9, 33), sat(2, 9, 60)], 5).lies.grain).toEqual([on(1, 9)]);
  });

  it("is a sprig of olive for an hour at the altar of Jesus", () => {
    expect(here([sat(0, 9, 60), sat(1, 9, 59, { by: "jesus" }), sat(2, 9, 60, { by: "babaji" })], 5).lies.sprig).toBeUndefined();
    expect(here([sat(3, 9, 60, { by: "jesus" })], 5).lies.sprig).toEqual([on(3, 9)]);
  });

  it("is a bottle of lamp oil at the seventh dawn, however far apart they are", () => {
    const dawns = [0, 2, 3, 9, 20, 21, 30].map((day) => sat(day, 6));
    expect(here(dawns.slice(0, 6), 40).lies.oil).toBeUndefined();
    expect(here(dawns, 40).lies.oil).toEqual([on(30, 6)]);
  });

  it("counts two sittings at one dawn once", () => {
    const dawns = [0, 1, 2, 3, 4, 5].map((day) => sat(day, 6));
    expect(here([...dawns, sat(5, 7)], 40).lies.oil).toBeUndefined();
  });

  it("is one kite for a morning and an evening of the same day, and the other for the next such day", () => {
    const first = [sat(0, 6), sat(0, 20)];
    expect(here([sat(0, 6), sat(1, 20)], 9).lies.kites).toBeUndefined();
    expect(here(first, 9).lies.kites).toEqual([on(0, 20)]);
    expect(here([...first, sat(3, 7), sat(3, 19), sat(4, 7), sat(4, 19)], 9).lies.kites).toEqual([on(0, 20), on(3, 19)]);
  });

  it("takes a sitting after midnight for the evening before", () => {
    expect(here([sat(0, 6), sat(1, 1)], 9).lies.kites).toEqual([on(1, 1)]);
  });

  it("is a strawberry each time the day of the first sitting comes round", () => {
    expect(here([sat(0, 9)], 364).lies.berry).toBeUndefined();
    expect(here([sat(0, 9), sat(5, 9)], 365).lies.berry).toEqual([on(0, 9)]);
    expect(here([sat(0, 9), sat(5, 9)], 731).lies.berry).toHaveLength(2);
  });

  it("is never more strawberries than there is room for", () => {
    expect(here([sat(0, 9)], 9000).lies.berry).toHaveLength(5);
  });

  it("is a ring for whoever comes back after forty days", () => {
    expect(here([sat(0, 9), sat(39, 9)], 60).lies.ring).toBeUndefined();
    expect(here([sat(0, 9), sat(40, 9), sat(41, 9)], 60).lies.ring).toEqual([on(40, 9)]);
  });

  it("warms a bead for each sitting, and there are 108", () => {
    expect(here([sat(0, 9), sat(1, 9)], 5).beads).toBe(2);
    expect(here(Array.from({ length: 130 }, (_, i) => sat(i, 9)), 200).beads).toBe(108);
  });

  it("opens a petal for each whole hour, and there are a thousand", () => {
    expect(here([sat(0, 9, 45), sat(1, 9, 45), sat(2, 9, 45)], 5).petals).toBe(2);
    expect(here(Array.from({ length: 400 }, (_, i) => sat(i, 9, 180)), 500).petals).toBe(1000);
  });

  it("lets the mustard grow with the hours, from a seed to a tree that is never quite done", () => {
    const grown = (many: number): number => here(Array.from({ length: many }, (_, i) => sat(i, 9, 60)), 900).grown;
    expect(grown(1)).toBeLessThan(0.05);
    expect(grown(30)).toBeGreaterThan(0.3);
    expect(grown(200)).toBeGreaterThan(0.9);
    expect(grown(800)).toBeLessThan(1);
  });

  it("doesn't mind in which order sittings are kept", () => {
    const sats = [sat(3, 20), sat(0, 9, 40), sat(3, 6)];
    expect(here([...sats].reverse(), 5)).toEqual(here(sats, 5));
  });

  it.each(PRASAD_NAMES)("has words of its own, and says where they are told: %s", (name) => {
    expect(PRASAD[name].says).toMatch(/^“.+” (Chapter \d+|(Matthew|Luke) \d+:\d+)$/);
  });
});
