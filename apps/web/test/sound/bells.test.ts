import type { Setting } from "@yogananda/core";
import { beforeEach, describe, expect, it } from "vitest";
import type { Phone } from "../../src/phone/phone.ts";
import { Bells, SETTLES_S } from "../../src/sound/bells.ts";

const MINUTE = 60_000;
const set: Setting = { minutes: 20, first: "temple", between: 1, through: "burma", last: "yoga" };

/** A player that only writes down what it was given. */
class Player extends EventTarget {
  src = "";
  currentTime = 0;
  paused = true;
  play = async (): Promise<void> => void (this.paused = false);
  pause = (): void => void (this.paused = true);
  removeAttribute = (): void => void (this.src = "");
  says(what: string): void {
    this.dispatchEvent(new Event(what));
  }
}

let player: Player;
let second: Player;
let now: number;
/** Each recording that was made, as the moments in it at which a bell rings, in seconds. */
let made: number[][];
let bells: Bells;
beforeEach(() => {
  [player, second, now, made] = [new Player(), new Player(), 0, []];
  bells = new Bells(player as unknown as HTMLAudioElement, {
    bring: async () => new Uint8Array(192),
    now: () => now,
    address(rings) {
      made.push(rings.map(({ at }) => Math.round(at)));
      return `sitting ${made.length}`;
    },
  }, second as unknown as HTMLAudioElement);
});

describe("the bells of a sitting", () => {
  it("ring once one has settled, on the way, and as the stick goes out", async () => {
    await bells.bring(set);
    bells.begin(set, { at: 0, minutes: 20 });
    expect(made).toEqual([[SETTLES_S, 600, 1200]]);
    expect(player.paused).toBe(false);
  });
  it("that are still to come are heard by someone who opens the page again", async () => {
    await bells.bring(set);
    now = 15 * MINUTE;
    bells.begin(set, { at: 0, minutes: 20 });
    expect(made).toEqual([[300]]);
  });
  it("keep to the clock after a phone has let the recording rest", async () => {
    await bells.bring(set);
    bells.begin(set, { at: 0, minutes: 20 });
    player.says("pause");
    now = 4 * MINUTE;
    player.says("play");
    expect(made.at(-1)).toEqual([360, 960]);
  });
  it("don't begin again when the recording merely plays on", async () => {
    await bells.bring(set);
    bells.begin(set, { at: 0, minutes: 20 });
    player.says("play");
    expect(made).toHaveLength(1);
  });
  it("fall silent for someone who ends early", async () => {
    await bells.bring(set);
    bells.begin(set, { at: 0, minutes: 20 });
    bells.end(undefined);
    expect([player.paused, player.src]).toEqual([true, ""]);
  });
  it("end with the last of them for someone who ends early, in the player that a phone lets play on", async () => {
    await bells.bring(set);
    bells.begin(set, { at: 0, minutes: 20 });
    bells.end("yoga");
    await new Promise((done) => setTimeout(done));
    expect([made.at(-1), player.paused, player.src, second.src]).toEqual([[0], false, "sitting 2", ""]);
  });
  it("go on for a stick that is lit before the last bell of the one before it has come", async () => {
    bells.end("yoga");
    bells.begin(set, { at: 0, minutes: 20 });
    await new Promise((done) => setTimeout(done));
    expect(made.at(-1)).toEqual([SETTLES_S, 600, 1200]);
  });
  it("are fewer on a stick that was broken shorter", async () => {
    await bells.bring(set);
    now = 4 * MINUTE;
    bells.begin(set, { at: 0, minutes: 14 });
    expect(made).toEqual([[600]]);
  });
  it("come as soon as they can, if the stick was lit before they were there", async () => {
    bells.begin(set, { at: 0, minutes: 20 });
    expect([made, player.paused]).toEqual([[[]], false]);
    now = 1000;
    await new Promise((done) => setTimeout(done));
    expect(made.at(-1)).toEqual([4, 599, 1199]);
  });
  it("don't come after the sitting was ended", async () => {
    bells.begin(set, { at: 0, minutes: 20 });
    bells.end(undefined);
    await new Promise((done) => setTimeout(done));
    expect([made.length, player.paused]).toEqual([1, true]);
  });
  it("are no reason to play anything if there are none", async () => {
    bells.begin({ minutes: 20, between: 0, through: "burma" }, { at: 0, minutes: 20 });
    expect([made, player.paused]).toEqual([[], true]);
  });
  it("can be heard one at a time, without a sitting", async () => {
    await bells.hear("clear");
    expect([made, second.paused, player.paused]).toEqual([[[0]], false, true]);
  });
});

describe("in an app, where the phone keeps the sitting", () => {
  const kept: unknown[] = [];
  const phone = { sit: async (sitting: unknown) => void kept.push(sitting), rise: async () => void kept.push("over") } as unknown as Phone;
  beforeEach(() => {
    kept.length = 0;
    bells = new Bells(player as unknown as HTMLAudioElement, { bring: async () => new Uint8Array(192), now: () => now, address: () => "alone" }, second as unknown as HTMLAudioElement, phone);
  });
  it("the phone is told when each of them rings, and the page plays nothing", () => {
    bells.begin(set, { at: 7, minutes: 20 });
    expect(kept).toEqual([{ at: 7, minutes: 20, bells: [{ at: SETTLES_S, ring: "temple" }, { at: 600, ring: "burma" }, { at: 1200, ring: "yoga" }] }]);
    expect(player.src).toBe("");
  });
  it("they count as heard until the incense is out", () => {
    bells.begin(set, { at: 0, minutes: 20 });
    now = 19 * MINUTE;
    expect(bells.isPlaying).toBe(true);
    now = 20 * MINUTE;
    expect(bells.isPlaying).toBe(false);
  });
  it("whoever ends early has the phone let go, and the last bell from the page", async () => {
    await bells.bring(set);
    bells.begin(set, { at: 0, minutes: 20 });
    bells.end("yoga");
    await new Promise((done) => setTimeout(done));
    expect([kept.at(-1), player.src]).toEqual(["over", "alone"]);
  });
});
