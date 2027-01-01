import { describe, expect, it } from "vitest";
import { bellsOf, breakAt, emberAfter, inExactWords, inWords, leftOf, lightAfter, satFor, setOn, standingOf, type Setting, settingIn, USUAL } from "../src/incense.ts";

const MINUTE = 60_000;

describe("a stick of incense", () => {
  it("burns for exactly as long as it was broken to", () => {
    const stick = { at: 1000, minutes: 20 };
    expect([0, 5, 19.5, 20, 45].map((passed) => leftOf(stick, 1000 + passed * MINUTE))).toEqual([20, 15, 0.5, 0, 0]);
  });
  it("is whole if the clock was set back since", () => {
    expect(leftOf({ at: 10 * MINUTE, minutes: 20 }, 0)).toBe(20);
  });
  it("breaks at every five minutes of its length", () => {
    expect([1, 0.34, 0.5, 0.09].map(breakAt)).toEqual([60, 20, 30, 5]);
  });
  it("is gone when it is broken off at the foot", () => {
    expect([breakAt(0.03), breakAt(-0.5)]).toEqual([0, 0]);
  });
  it("is never longer than three whole ones", () => {
    expect(breakAt(4)).toBe(180);
  });
  it("tells its length in words", () => {
    expect([5, 25, 30, 60, 12.4].map(inWords)).toEqual(["five minutes", "twenty-five minutes", "thirty minutes", "an hour", "ten minutes"]);
  });
  it("tells more than an hour in words", () => {
    expect([70, 90, 120, 145, 180].map(inWords)).toEqual(["an hour and ten minutes", "an hour and a half", "two hours", "two hours and twenty-five minutes", "three hours"]);
  });
  it("still has a few minutes when it is nearly out", () => {
    expect(inWords(0.4)).toBe("a few minutes");
  });
  it("is told to the minute once it has been sat", () => {
    expect([1, 9, 20, 23, 30, 47, 60, 61, 90, 132, 180].map(inExactWords)).toEqual(["one minute", "nine minutes", "twenty minutes", "twenty-three minutes", "thirty minutes", "forty-seven minutes", "an hour", "an hour and one minute", "an hour and a half", "two hours and twelve minutes", "three hours"]);
  });
});

describe("the sticks in the cup", () => {
  it("are one for up to an hour", () => {
    expect(standingOf(30, 30)).toEqual({ heights: [0.5], burning: 0 });
  });
  it("are whole ones, and what is left over", () => {
    expect(standingOf(150, 150)).toEqual({ heights: [1, 1, 0.5], burning: 0 });
  });
  it("burn down one after another", () => {
    expect(standingOf(150, 75)).toEqual({ heights: [0, 0.75, 0.5], burning: 1 });
  });
  it("go over to the next one just as one is out", () => {
    expect(standingOf(120, 60)).toEqual({ heights: [0, 1], burning: 1 });
  });
  it("are all out at the end", () => {
    expect(standingOf(90, 0)).toEqual({ heights: [0, 0], burning: 1 });
  });
});

const set: Setting = { minutes: 40, first: "temple", between: 1, through: "burma", last: "yoga" };

describe("the bells on the stick", () => {
  it("ring as it is lit, halfway, and when it is out", () => {
    expect(bellsOf(set)).toEqual([{ at: 0, ring: "temple" }, { at: 20, ring: "burma" }, { at: 40, ring: "yoga" }]);
  });
  it("hang at even distances", () => {
    expect(bellsOf({ ...set, between: 3 }).map(({ at }) => at)).toEqual([0, 10, 20, 30, 40]);
  });
  it("can all be taken off", () => {
    expect(bellsOf({ ...set, first: undefined, between: 0, last: undefined })).toEqual([]);
  });
  it("are still to come on one that burns", () => {
    expect(setOn(set, { minutes: set.minutes })).toEqual(set);
  });
  it("aren't there on the way any more once it was broken shorter", () => {
    expect(bellsOf(setOn(set, { minutes: 30 }))).toEqual([{ at: 0, ring: "temple" }, { at: 30, ring: "yoga" }]);
  });
});

describe("what someone has set", () => {
  it("is read as it was kept", () => {
    expect(settingIn(JSON.parse(JSON.stringify(set)))).toEqual(set);
  });
  it("can be that no bell rings", () => {
    const silent = { minutes: 40, between: 0, through: "burma" } as const;
    expect(settingIn(silent)).toEqual(silent);
  });
  it("is put right where it is damaged", () => {
    expect(settingIn({ minutes: 1e9, between: -4, first: "gong", through: 7, last: "yoga" })).toEqual({ minutes: 180, between: 0, through: USUAL.through, last: "yoga" });
  });
  it("is nothing if it is something else", () => {
    expect([settingIn(null), settingIn(40), settingIn([])]).toEqual([undefined, undefined, undefined]);
  });
});

describe("how long someone sat", () => {
  const stick = { at: 0, minutes: 40 };
  it("is as long as the stick, once it is out", () => {
    expect(satFor(stick, 500 * MINUTE)).toBe(40);
  });
  it("is what had burned, for someone who ended early", () => {
    expect(satFor(stick, 23.7 * MINUTE)).toBe(23);
  });
  it("is nothing within the first minute", () => {
    expect(satFor(stick, 40_000)).toBe(0);
  });
});

describe("the light when it is out", () => {
  it("rises slowly, stays, and goes", () => {
    expect(lightAfter(0)).toBe(0);
    expect(lightAfter(3)).toBeLessThan(0.35);
    expect(lightAfter(12)).toBe(1);
    expect(lightAfter(40)).toBe(0);
  });
  it("doesn't come for a stick that is still burning", () => {
    expect(lightAfter(-5)).toBe(0);
  });
});

describe("the ember that rises", () => {
  it("isn't there while the stick burns, nor as long as it takes to notice", () => {
    expect([-60, 0, 1].map((seconds) => emberAfter(seconds).along)).toEqual([undefined, undefined, undefined]);
  });
  it("is on its way for a few seconds, and then the star shines", () => {
    expect(emberAfter(4).along).toBeGreaterThan(0.3);
    expect(emberAfter(4).star).toBe(0);
    expect(emberAfter(9)).toEqual({ along: undefined, star: 1 });
  });
  it("leaves the altar as it was after a minute", () => {
    expect(emberAfter(61)).toEqual({ along: undefined, star: 0 });
  });
});
