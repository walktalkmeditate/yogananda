import { beforeEach, describe, expect, it } from "vitest";
import { Regain } from "../../src/world/regain.ts";

const SOON = 5000;
const LATER = 60_000;

let did: string[];
let [gone, mayBegin, remembers, now] = [false, true, true, 0];
let begun: number | undefined;
const given = {
  isGone: () => gone,
  mayBeginAgain: () => mayBegin,
  beginAgain: () => void did.push("begins again"),
  goOn: () => {
    did.push("goes on");
    gone = false;
  },
  now: () => now,
  begun: () => begun,
  remember: (at: number) => {
    if (remembers) begun = at;
    return remembers;
  },
};
const altar = (): Regain => new Regain(given);
/** A page that can't go on without beginning again. */
const mala = (): Regain => new Regain({ ...given, goOn: undefined });
/** The phone takes the card while nobody looks, and keeps it or not. */
const taken = (page: Regain, isGivenBack = false): void => {
  gone = !isGivenBack;
  page.lost();
};
beforeEach(() => {
  [did, gone, mayBegin, remembers, now, begun] = [[], false, true, true, 1_000_000, undefined];
});

describe("a page that a phone took the graphics card from", () => {
  it.each([true, false])("begins again (given back: %s)", (isGivenBack) => {
    const page = altar();
    taken(page, isGivenBack);
    page.look();
    expect(did).toEqual(["begins again"]);
  });
  it("is left alone if nothing was taken", () => {
    altar().look();
    expect(did).toEqual([]);
  });
  it("notices it even if nobody said so", () => {
    gone = true;
    altar().look();
    expect(did).toEqual(["begins again"]);
  });
  it("goes on as it is while somebody listens or writes", () => {
    const page = altar();
    mayBegin = false;
    taken(page);
    page.look();
    expect(did).toEqual(["goes on"]);
  });
  it("begins again the next time somebody comes back, if it couldn't before", () => {
    const page = altar();
    mayBegin = false;
    taken(page, true);
    page.look();
    expect(did).toEqual([]);
    mayBegin = true;
    page.look();
    expect(did).toEqual(["begins again"]);
  });
  it("doesn't begin again over and over on a phone that takes it each time", () => {
    const first = altar();
    taken(first);
    first.look();
    now += SOON;
    const next = altar();
    taken(next);
    next.look();
    expect(did).toEqual(["begins again", "goes on"]);
  });
  it("waits until it may begin again, if it can't go on", () => {
    begun = now;
    now += SOON;
    const page = mala();
    taken(page);
    const wait = page.look()!;
    expect([did, wait > 0]).toEqual([[], true]);
    now += wait;
    expect(page.look()).toBeUndefined();
    expect(did).toEqual(["begins again"]);
  });
  it("goes on where a browser keeps nothing, for it might begin again without end", () => {
    remembers = false;
    const page = altar();
    taken(page);
    now += LATER;
    page.look();
    expect(did).toEqual(["goes on"]);
  });
});
