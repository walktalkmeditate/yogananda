import type { Sat, SkyYear } from "@yogananda/core";
import { describe, expect, it } from "vitest";
import { spotOf } from "../../src/sky/ribbons.ts";
import { nextIn, under } from "../../src/sky/under.ts";
import { besideOf, layOut, seatedFrom, seen } from "../../src/sky/view.ts";
import { ROUND, wrap } from "../../src/sky/worlds.ts";

const view = layOut(390, 780);
const [home, seated] = [Math.log(view.home), Math.log(seatedFrom(view))];
const turn = { yaw: -0.16, pitch: 0.46 };
const DAY = 86_400_000;
const sat = (day: number, hour = 6, minutes = 40): Sat => ({ at: day * DAY + hour * 3_600_000, minutes, ahead: 0 });
const year = (from: number): SkyYear => ({ from, days: 365, sats: [sat(from + 30), sat(from + 200, 19)] });
const years = [year(20_000), year(20_365), year(20_730)];
const sky = (far: number, front = 1) => ({ view, turn, turned: 0, far, front, years });
const at = (far: number, spot: [number, number, number]): [number, number] => {
  const { x, y } = seen(view, { ...turn, away: Math.exp(far) }, spot);
  return [x, y];
};

describe("the way in, from a touch on the middle", () => {
  it("leads from the year, through its star, to whoever sits there", () => {
    const to = nextIn(home, home, seated);
    expect(wrap(to)).toBeCloseTo(seated);
    expect(to).toBeLessThan(home);
  });
  it("leads from whoever sits to the year in their heart", () => {
    expect(nextIn(seated, home, seated)).toBeCloseTo(home);
  });
  it("leads from the galaxies to the year as well", () => {
    expect(nextIn((home + seated) / 2, home, seated)).toBeCloseTo(home);
  });
  it("leads from the star back to whoever it is", () => {
    expect(nextIn(ROUND - 0.5, home, seated)).toBeCloseTo(seated);
  });
});

describe("what is under a finger", () => {
  it("is the middle, wherever somebody is on the way", () => {
    for (const far of [home, 4, seated, ROUND - 0.3, home + 2 * ROUND]) expect(under(sky(far), view.x + 5, view.y - 5)).toBe("middle");
  });
  it("is a sitting, where its arc is", () => {
    const one = years[1]!.sats[1]!;
    expect(under(sky(home), ...at(home, spotOf(years[1]!, one, 0.5)))).toEqual({ sat: one });
  });
  it("is another year, where that is seen beside this one", () => {
    const far = Math.log(14);
    const { x, y, z } = besideOf(1);
    expect(under(sky(far), ...at(far, [x, y, z]))).toEqual({ year: 2 });
  });
  it("is this year, when it is seen from far", () => {
    const far = Math.log(7);
    expect(under(sky(far), ...at(far, [0, 0.8, 0]))).toEqual({ year: 1 });
  });
  it("is nothing beside them, or among the galaxies", () => {
    expect(under(sky(home), 4, 4)).toBeUndefined();
    expect(under(sky(5.5), 40, 200)).toBeUndefined();
  });
  it("is only the middle, when nobody has sat", () => {
    const empty = { ...sky(home, -1), years: [] };
    expect(under(empty, view.x + 60, view.y)).toBeUndefined();
    expect(under(empty, view.x, view.y)).toBe("middle");
  });
});
