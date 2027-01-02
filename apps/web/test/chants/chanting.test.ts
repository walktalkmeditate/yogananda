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
  broken = false;
  /** Whether nothing can be played now. */
  fails = false;
  time = 0;
  level = 0;
  private tell: () => void = () => undefined;
  onChange(watcher: () => void): () => void {
    this.tell = watcher;
    return () => undefined;
  }
  say(address: string): Promise<boolean> {
    this.finished = this.broken = false;
    this.saying = this.fails ? undefined : address;
    this.tell();
    return Promise.resolve(!this.fails);
  }
  hush(): void {
    this.saying = undefined;
    this.tell();
  }
  /** As from a lock screen or a pair of headphones. */
  goesOn(address: string): void {
    this.saying = address;
    this.tell();
  }
  breaks(): void {
    this.broken = true;
    this.hush();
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
let failed: string[];
let chanting: Chanting;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("fetch", () => Promise.resolve({ ok: true, json: () => Promise.resolve(chant) }));
  voice = new FakeVoice();
  shown = [];
  failed = [];
  chanting = new Chanting(voice, { sung: (line, words) => shown.push({ line, words }), changed: () => undefined, failed: (what) => failed.push(what) });
});
afterEach(() => vi.useRealTimers());

describe("a chant at the altar", () => {
  it("rings its last bell before it is over, or a dark phone would silence it", async () => {
    const heard: (string | undefined)[] = [];
    chanting = new Chanting(voice, { sung: () => undefined, changed: (stage) => stage === undefined && heard.push(voice.saying), failed: () => undefined });
    await chanting.begin("door", 5);
    voice.time = 200;
    voice.comesToItsEnd();
    vi.advanceTimersByTime(5 * 60_000);
    expect([heard.length, heard[0] !== undefined, chanting.isRinging]).toEqual([1, true, true]);
  });
  it("goes on from the lock screen where it was let rest", async () => {
    await chanting.begin("door", 0);
    voice.time = 40;
    voice.hush();
    const said = vi.spyOn(voice, "say");
    chanting.goOn();
    expect(said.mock.calls).toEqual([[SOUND, 40]]);
  });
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
  it("waits when the phone pauses it, and goes on with it", async () => {
    await chanting.begin("door", 5);
    voice.time = 70;
    voice.hush();
    expect(chanting.stage).toBe("softer");
    voice.goesOn(SOUND);
    voice.comesToItsEnd();
    expect(chanting.stage).toBe("silence");
  });
  it("can be stopped while the phone has it paused", async () => {
    await chanting.begin("door", 5);
    voice.hush();
    chanting.stop();
    expect(chanting.stage).toBeUndefined();
  });
  it("gives way in the silence too, and rings no bell over what is said", async () => {
    await chanting.begin("door", 5);
    voice.comesToItsEnd();
    await voice.say("/voice/12-31.mp3");
    vi.advanceTimersByTime(10 * 60_000);
    expect([chanting.stage, voice.saying]).toEqual([undefined, "/voice/12-31.mp3"]);
  });
  it("says so when the rest of a chant can't be loaded", async () => {
    await chanting.begin("door", 5);
    voice.breaks();
    expect([chanting.stage, failed]).toEqual([undefined, ["chant"]]);
  });
  it("has the bell with it from the start, for a phone that loses its signal", async () => {
    const asked: string[] = [];
    vi.stubGlobal("URL", { createObjectURL: () => "blob:bell" });
    vi.stubGlobal("fetch", (address: string) => (asked.push(address), Promise.resolve({ ok: true, json: () => Promise.resolve(chant), blob: () => Promise.resolve({}) })));
    await chanting.begin("door", 1);
    expect(asked).toContain(BELL);
    await vi.advanceTimersByTimeAsync(0);
    voice.comesToItsEnd();
    vi.advanceTimersByTime(60_000);
    expect(voice.saying).toBe("blob:bell");
  });
  it("says that the silence is over when the bell can't sound", async () => {
    await chanting.begin("door", 1);
    voice.comesToItsEnd();
    voice.fails = true;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(failed).toEqual(["bell"]);
  });
  it("says so when the sound can't play", async () => {
    voice.fails = true;
    expect(await chanting.begin("door", 5)).toBe(false);
  });
  it("says so when the words can't be loaded", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
    expect(await chanting.begin("door", 5)).toBe(false);
    expect([chanting.stage, voice.saying]).toEqual([undefined, undefined]);
  });
});
