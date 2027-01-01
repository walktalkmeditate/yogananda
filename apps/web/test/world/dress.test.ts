import { occasionAt } from "@yogananda/core";
import { describe, expect, it } from "vitest";
import { garlandOn, wornOn, wreathOn } from "../../src/world/dress.ts";
import { tiesAlong, untilOver } from "../../src/world/ties.ts";

const on = (place: string, month: number, day: number) => occasionAt(place, new Date(2027, month - 1, day, 21));

describe("what an altar wears", () => {
  it("has a toran and lamps on a master's own day", () => {
    expect(wornOn(on("altar", 5, 10)!)).toMatchObject({ cloth: "gold", toran: { flower: "marigold" }, lamps: true });
  });
  it("is only white at the full moon", () => {
    const night = Array.from({ length: 31 }, (_, i) => on("within", 1, i + 1)).find((one) => one?.id === "full-moon")!;
    expect(wornOn(night)).toEqual({ cloth: "white", falls: "jasmine", lamps: false });
  });
});

describe("a garland", () => {
  it("is holly for Jesus at Christmas, and for nobody else", () => {
    const christmas = on("altar", 12, 25);
    expect([garlandOn("jesus", "olive", christmas), garlandOn("yogananda", "rose", christmas)]).toEqual(["holly", "rose"]);
  });
  it("is its own on an ordinary day", () => expect(garlandOn("yogananda", "rose", undefined)).toBe("rose"));
});

describe("a wreath", () => {
  it("is wound around whoever's day it is, and nobody else", () => {
    const day = on("altar", 1, 5);
    expect([wreathOn("yogananda", "rose", day), wreathOn("babaji", "rhododendron", day)]).toEqual(["marigold", undefined]);
  });
  it("is of other flowers than his garland on his birthday", () => expect(wreathOn("lahiri-mahasaya", "marigold", on("altar", 9, 30))).toBe("jasmine"));
  it("isn't there for the full moon", () => {
    const night = Array.from({ length: 31 }, (_, i) => on("altar", 1, i + 1)).find((one) => one?.id === "full-moon")!;
    expect(wreathOn("babaji", "rhododendron", night)).toBeUndefined();
  });
});

describe("what hangs over the pictures", () => {
  const line = [0, 0.1, 0.2, 0.3, 0.4].map((x): [number, number] => [x, 0.4]);
  it("ends before it would reach down over one", () => {
    expect(untilOver(line, [{ left: 0.15, right: 0.35, top: 0.36 }], 0.06)).toEqual(line.slice(0, 2));
  });
  it("goes all the way where it hangs high enough", () => {
    expect(untilOver(line, [{ left: 0.15, right: 0.35, top: 0.3 }], 0.06)).toEqual(line);
  });
});

describe("the ties of a toran", () => {
  const corner: [number, number][] = [[0, 0], [0.3, 0], [0.3, 0.3]];
  it("begin and end with the line", () => {
    const ties = tiesAlong(corner, 0.15);
    expect([ties[0], ties.at(-1)].flat().map((v) => Math.round(v! * 1000) / 1000)).toEqual([0, 0, 0.3, 0.3]);
  });
  it("are as far apart along it as each other", () => {
    const ties = tiesAlong(corner, 0.15);
    const apart = ties.slice(1).map(([x, y], i) => Math.abs(x - ties[i]![0]) + Math.abs(y - ties[i]![1]));
    expect(apart.every((one) => Math.abs(one - 0.15) < 1e-6)).toBe(true);
  });
});
