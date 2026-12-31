import type { Chant, SungLine } from "@yogananda/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Chanting, type Sounding } from "../../src/chants/chanting.ts";

const chant: Chant = {
  id: "door",
  title: "Door of My Heart",
  by: "Paramhansa Yogananda",
  seconds: 200,
  stages: { softer: 60, within: 100, silence: 150 },
  lines: [{ at: 7, words: [["Door", 7], ["of", 8]] }],
};

/** The page's voice, played by hand. */
class FakeVoice implements Sounding {
  saying: string | undefined;
  finished = false;
  time = 0;
  level = 0;
  private tell: () => void = () => undefined;
  onChange(watcher: () => void): () => void {
    this.tell = watcher;
    return () => undefined;
  }
  say(address: string): Promise<boolean> {
    this.finished = false;
    this.saying = address;
    this.tell();
    return Promise.resolve(true);
  }
  hush(): void {
    this.saying = undefined;
    this.tell();
  }
  comesToItsEnd(): void {
    this.finished = true;
    this.hush();
  }
}

const SOUND = "/voice/chant-door.mp3";
const BELL = "/voice/bell.mp3";
let voice: FakeVoice;
let shown: { line: SungLine | undefined; words: number }[];
let chanting: Chanting;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", () => Promise.resolve({ ok: true, json: () => Promise.resolve(chant) }));
  voice = new FakeVoice();
  shown = [];
  chanting = new Chanting(voice, { sung: (line, words) => shown.push({ line, words }), changed: () => undefined });
});
afterEach(() => vi.useRealTimers());

describe("a chant at the altar", () => {
  it("plays the chant that was chosen", async () => {
    await chanting.begin("door", 5);
    expect([voice.saying, chanting.stage]).toEqual([SOUND, "together"]);
  });
  it("begins to sound at the touch itself, as a phone asks", () => {
    void chanting.begin("door", 5);
    expect(voice.saying).toBe(SOUND);
  });
  it("shows the words as they are sung", async () => {
    await chanting.begin("door", 5);
    voice.time = 7.5;
    chanting.step();
    expect(shown.at(-1)).toEqual({ line: chant.lines[0], words: 1 });
  });
  it("goes inward with the chant", async () => {
    await chanting.begin("door", 5);
    voice.time = 130;
    expect(chanting.stage).toBe("within");
    expect(chanting.inward).toBeGreaterThan(0.6);
  });
  it("is silent for as long as was asked, and then a bell sounds", async () => {
    await chanting.begin("door", 5);
    voice.comesToItsEnd();
    vi.advanceTimersByTime(5 * 60_000 - 1);
    expect([chanting.stage, voice.saying]).toEqual(["silence", undefined]);
    vi.advanceTimersByTime(1);
    expect([chanting.stage, voice.saying]).toEqual([undefined, BELL]);
  });
  it("has no bell after a chant without a silence", async () => {
    await chanting.begin("door", 0);
    voice.comesToItsEnd();
    vi.advanceTimersByTime(60_000);
    expect([chanting.stage, voice.saying]).toEqual([undefined, undefined]);
  });
  it("rings no bell once it was stopped in the silence", async () => {
    await chanting.begin("door", 1);
    voice.comesToItsEnd();
    chanting.stop();
    vi.advanceTimersByTime(120_000);
    expect(voice.saying).toBeUndefined();
  });
  it("gives way to whatever else is said", async () => {
    await chanting.begin("door", 5);
    await voice.say("/voice/12-31.mp3");
    expect([chanting.stage, voice.saying]).toEqual([undefined, "/voice/12-31.mp3"]);
  });
  it("comes back out slowly after it ends", async () => {
    await chanting.begin("door", 0);
    voice.time = 150;
    voice.comesToItsEnd();
    const at = [0, 3000, 30_000].map((ms) => (vi.advanceTimersByTime(ms), chanting.inward));
    expect(at[0]).toBeGreaterThan(at[1]!);
    expect(at[2]).toBe(0);
  });
  it("says so when the chant can't be loaded", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    expect(await chanting.begin("door", 5)).toBe(false);
    expect([chanting.stage, voice.saying]).toEqual([undefined, undefined]);
  });
});
