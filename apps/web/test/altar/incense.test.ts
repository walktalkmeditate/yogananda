import { hourOfDay } from "@yogananda/core";
import { beforeEach, describe, expect, it } from "vitest";
import { Sitting } from "../../src/altar/incense.ts";

const MINUTE = 60_000;
const BEGAN = Date.UTC(2027, 0, 1, 12);

let kept: Map<string, string>;
let now: number;
const open = (): Sitting =>
  new Sitting({
    recall: (key, otherwise) => (kept.has(key) ? JSON.parse(kept.get(key)!) : otherwise),
    keep: (key, value) => void kept.set(key, JSON.stringify(value)),
    now: () => now,
    ahead: () => 330,
  });
const sats = (): unknown => JSON.parse(kept.get("sats") ?? "[]");
const later = (minutes: number): void => void (now = BEGAN + minutes * MINUTE);

beforeEach(() => {
  kept = new Map();
  now = BEGAN;
});

describe("somebody's incense", () => {
  it("stands there unlit, as long as they set it the last time", () => {
    open().set({ minutes: 40 });
    expect([open().setting.minutes, open().standing.heights, open().burns]).toEqual([40, [40 / 60], false]);
  });
  it("is as long as it was before bells could be set", () => {
    kept.set("incense-length", "35");
    expect([open().setting.minutes, open().isSet]).toEqual([35, false]);
  });
  it("brings something back in the morning, and not the day it was lit", () => {
    const incense = open();
    incense.set({ minutes: 40 });
    incense.light();
    later(41);
    incense.look();
    expect(incense.prasad.lies).toEqual({});
    later(24 * 60);
    expect(incense.prasad.lies).toEqual({ mustard: [BEGAN], grain: [BEGAN] });
  });
  it("has been set once anything about it was", () => {
    open().set({ between: 2 });
    expect(open().isSet).toBe(true);
  });
  it("burns on while the page is closed", () => {
    const incense = open();
    incense.set({ minutes: 40 });
    incense.light();
    later(10);
    expect([open().burns, open().standing.heights]).toEqual([true, [0.5]]);
  });
});

describe("the times somebody sat today", () => {
  const began = (at: number): number => hourOfDay(new Date(at));
  it("has the one that is going on, as long as it is going to be", () => {
    const incense = open();
    incense.set({ minutes: 30 });
    incense.light();
    later(10);
    expect(incense.today).toEqual([[began(BEGAN), began(BEGAN) + 0.5]]);
  });
  it("has one that was put out early, as long as it was", () => {
    const incense = open();
    incense.light();
    later(6);
    incense.end();
    expect(incense.today).toEqual([[began(BEGAN), began(BEGAN) + 0.1]]);
  });
  it("is empty again in the morning", () => {
    const incense = open();
    incense.set({ minutes: 30 });
    incense.light();
    later(31);
    incense.look();
    later(24 * 60);
    expect(incense.today).toEqual([]);
  });
});

describe("a sitting", () => {
  it("is kept once the stick is out", () => {
    const incense = open();
    incense.set({ minutes: 40 });
    incense.light();
    later(41);
    incense.look();
    incense.look();
    expect(sats()).toEqual([{ at: BEGAN, minutes: 40, ahead: 330 }]);
  });
  it("makes a sky, but not if it was over within a minute", () => {
    const incense = open();
    incense.light();
    later(0.4);
    incense.end();
    expect([sats(), incense.hasSky]).toEqual([[], false]);
    incense.light();
    later(3);
    incense.end();
    expect(incense.hasSky).toBe(true);
  });
  it("is kept before another stick is lit in the place of the one that burned down", () => {
    open().light();
    later(200);
    const next = open();
    next.light();
    expect(sats()).toEqual([{ at: BEGAN, minutes: 20, ahead: 330 }]);
  });
  it("isn't stretched by another tab that didn't hear of its end", () => {
    const older = open();
    older.light();
    later(3);
    open().end();
    later(30);
    older.look();
    expect([sats(), older.burns]).toEqual([[{ at: BEGAN, minutes: 3, ahead: 330 }], false]);
  });
  it("goes on in a browser that keeps nothing", () => {
    const incense = new Sitting({ recall: (_, otherwise) => otherwise, keep: () => undefined, now: () => now, ahead: () => 0 });
    incense.light();
    later(5);
    incense.look();
    expect(incense.burns).toBe(true);
  });
  it("knows at whose altar it was sat", () => {
    const incense = open();
    incense.light("babaji");
    expect(incense.place).toBe("babaji");
    incense.shorten(10);
    later(4);
    incense.end();
    expect([sats(), incense.place]).toEqual([[{ at: BEGAN, minutes: 4, ahead: 330, by: "babaji" }], "babaji"]);
    incense.clear();
    expect(incense.place).toBe("altar");
  });
  it("lasts as long as the one stick there, of which so much is left", () => {
    const incense = open();
    incense.set({ minutes: 30 });
    incense.light("babaji");
    expect(incense.share).toBe(0.5);
    later(15);
    expect(incense.share).toBe(0.25);
    incense.clear();
    incense.set({ minutes: 120 });
    incense.light("babaji");
    later(15 + 60);
    expect(incense.share).toBe(0.5);
  });
  it("isn't kept again after somebody has taken it out of their sky", () => {
    const incense = open();
    incense.light();
    later(21);
    incense.look();
    kept.set("sats", "[]");
    open().look();
    expect(sats()).toEqual([]);
  });
  it("is kept by whichever page is opened next, if this one was closed", () => {
    const incense = open();
    incense.light();
    later(600);
    open().look();
    expect(sats()).toEqual([{ at: BEGAN, minutes: 20, ahead: 330 }]);
  });
  it("isn't kept before it is over", () => {
    const incense = open();
    incense.light();
    later(10);
    incense.look();
    expect(sats()).toEqual([]);
  });
  it("counts as long as it was, for someone who ends it early", () => {
    const incense = open();
    incense.light();
    later(7.5);
    incense.end();
    expect([sats(), incense.burns, Math.round(incense.outFor!)]).toEqual([[{ at: BEGAN, minutes: 7, ahead: 330 }], false, 0]);
  });
  it("leaves the stick as long as it was for the next one", () => {
    const incense = open();
    incense.set({ minutes: 40 });
    incense.light();
    later(7.5);
    incense.end();
    incense.clear();
    expect(incense.standing.heights).toEqual([40 / 60]);
  });
  it("that was lit by mistake and put out at once is nothing", () => {
    const incense = open();
    incense.light();
    now += 20_000;
    incense.end();
    expect(sats()).toEqual([]);
  });
  it("can be made shorter on the way, and goes on counting from its beginning", () => {
    const incense = open();
    incense.set({ minutes: 40 });
    incense.light();
    later(10);
    incense.shorten(15);
    expect([incense.left, incense.setting.minutes]).toEqual([15, 40]);
    later(25);
    incense.look();
    expect(sats()).toEqual([{ at: BEGAN, minutes: 25, ahead: 330 }]);
  });
  it("can't be made longer", () => {
    const incense = open();
    incense.light();
    later(10);
    incense.shorten(50);
    expect(incense.left).toBe(10);
  });
});

describe("the bells on the incense", () => {
  const hung = (incense: Sitting) => incense.bells.map(({ ring, stick, height, onCup }) => ({ ring, stick, height: Math.round(height * 100) / 100, onCup }));

  it("hang where the ember comes to them, and the last on the cup", () => {
    const incense = open();
    incense.set({ minutes: 90, between: 1 });
    expect(hung(incense)).toEqual([{ ring: "temple", stick: 0, height: 1, onCup: false }, { ring: "burma", stick: 0, height: 0.25, onCup: false }, { ring: "yoga", stick: 1, height: 0, onCup: true }]);
  });
  it("leave their thread where there is none, so that one can be hung there again", () => {
    const incense = open();
    incense.change("first", undefined);
    expect(hung(incense)[0]).toEqual({ ring: undefined, stick: 0, height: 0.33, onCup: false });
    expect(open().setting.first).toBeUndefined();
  });
  it("fall as the ember comes to them", () => {
    const incense = open();
    incense.set({ minutes: 20, between: 1 });
    incense.light();
    later(10.05);
    expect(incense.bells.map(({ fallen }) => fallen > 0)).toEqual([true, true, false]);
  });
  it("swing when they are touched", () => {
    const incense = open();
    now += 1000;
    incense.touched(0);
    now += 500;
    expect(incense.bells[0]!.swung).toBeCloseTo(0.5);
  });
});
