import { beforeEach, describe, expect, it, vi } from "vitest";

class FakeAudio extends EventTarget {
  src = "";
  volume = 1;
  error: object | null = null;
  currentTime = 0;
  paused = true;
  play = async (): Promise<void> => void (this.paused = false);
  pause = (): void => void (this.paused = true);
}

let audio: FakeAudio;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("document", { hidden: false });
  vi.stubGlobal("Audio", class extends FakeAudio {
    constructor() {
      super();
      audio = this;
    }
  });
});

async function behind(from = 0) {
  const { Behind } = await import("../../src/chants/behind.ts");
  const kept: number[] = [];
  return { behind: new Behind(["door", "polestar"], from, (at) => kept.push(at)), kept };
}

describe("the chants behind the book", () => {
  it("begins with the one that was playing the last time", async () => {
    const { behind: one } = await behind(1);
    one.play();
    expect([audio.src, audio.paused]).toEqual(["/voice/chant-polestar-behind.mp3", false]);
  });
  it("goes on to the next, and from the last to the first", async () => {
    const { behind: one, kept } = await behind();
    one.play();
    audio.dispatchEvent(new Event("ended"));
    expect(audio.src).toBe("/voice/chant-polestar-behind.mp3");
    audio.dispatchEvent(new Event("ended"));
    expect(audio.src).toBe("/voice/chant-door-behind.mp3");
    expect(kept).toEqual([1, 0]);
  });
  it("fades before it rests, and then goes on from where it was", async () => {
    const { behind: one } = await behind();
    one.play();
    audio.currentTime = 40;
    one.rest();
    expect(audio.paused).toBe(false);
    vi.advanceTimersByTime(3000);
    expect(audio.paused).toBe(true);
    one.play();
    expect([audio.currentTime, audio.paused]).toEqual([40, false]);
  });
  it("doesn't stop when the voice goes on before it has faded", async () => {
    const { behind: one } = await behind();
    one.play();
    one.rest();
    vi.advanceTimersByTime(300);
    one.play();
    vi.advanceTimersByTime(5000);
    expect([audio.paused, audio.volume]).toEqual([false, 1]);
  });
  it("rests on an iPhone too, where no page can turn a sound down", async () => {
    const { behind: one } = await behind();
    Object.defineProperty(audio, "volume", { get: () => 1, set: () => undefined });
    one.play();
    one.rest();
    vi.advanceTimersByTime(3000);
    expect(audio.paused).toBe(true);
  });
  it("rests at once on a page that nobody sees, where a clock ticks slowly", async () => {
    const { behind: one } = await behind();
    one.play();
    vi.advanceTimersByTime(5000);
    vi.stubGlobal("document", { hidden: true });
    one.rest();
    expect(audio.paused).toBe(true);
  });
  it("asks again for a chant that didn't load", async () => {
    const { behind: one } = await behind();
    one.play();
    audio.src = "broken";
    audio.error = {};
    one.play();
    expect(audio.src).toBe("/voice/chant-door-behind.mp3");
  });
});
