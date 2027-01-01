import { beforeEach, describe, expect, it } from "vitest";
import { Regain } from "../../src/world/regain.ts";

let did: string[];
let [gone, mayBegin, now] = [false, true, 0];
let begun: number | undefined;
const regain = (): Regain =>
  new Regain({
    isGone: () => gone,
    mayBeginAgain: () => mayBegin,
    beginAgain: () => void did.push("begins again"),
    goOn: () => void did.push("goes on"),
    now: () => now,
    begun: () => begun,
    remember: (at) => void (begun = at),
  });
beforeEach(() => {
  [did, gone, mayBegin, now, begun] = [[], false, true, 1_000_000, undefined];
});

describe("a page that a phone took the graphics card from", () => {
  it("begins again, whether or not it was given back", () => {
    for (const isStillGone of [true, false]) {
      const page = regain();
      gone = isStillGone;
      begun = undefined;
      page.lost();
      page.look();
    }
    expect(did).toEqual(["begins again", "begins again"]);
  });
  it("is left alone if nothing was taken", () => {
    regain().look();
    expect(did).toEqual([]);
  });
  it("goes on as it is while somebody listens or writes", () => {
    const page = regain();
    [gone, mayBegin] = [true, false];
    page.lost();
    page.look();
    expect(did).toEqual(["goes on"]);
  });
  it("has nothing to do while somebody listens, if it was given back", () => {
    const page = regain();
    mayBegin = false;
    page.lost();
    page.look();
    expect(did).toEqual([]);
  });
  it("doesn't begin again over and over on a phone that takes it each time", () => {
    const page = regain();
    gone = true;
    page.lost();
    page.look();
    const next = regain();
    now += 5000;
    next.lost();
    next.look();
    expect(did).toEqual(["begins again", "goes on"]);
  });
  it("notices it even if nobody said so", () => {
    gone = true;
    regain().look();
    expect(did).toEqual(["begins again"]);
  });
});
