import { beforeEach, expect, test, vi } from "vitest";

/** As a browser does it: another recording goes back to the default speed. */
class FakeAudio extends EventTarget {
  playbackRate = 1;
  defaultPlaybackRate = 1;
  currentTime = 0;
  volume = 1;
  ended = false;
  error = null;
  set src(_: string) {
    this.playbackRate = this.defaultPlaybackRate;
    this.ended = false;
  }
  play = async (): Promise<void> => undefined;
}

let audio: FakeAudio;
beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("Audio", class extends FakeAudio {
    constructor() {
      super();
      audio = this;
    }
  });
  vi.stubGlobal("fetch", () => Promise.reject(new Error("no track")));
});

test("a new speed is heard at once, in the middle of a recording", async () => {
  const { voice } = await import("../../src/line/voice.ts");
  await voice.say("/voice/chapter-10.mp3");
  voice.speed = 1.5;
  expect(audio.playbackRate).toBe(1.5);
});

test("the next recording is said at the speed that was chosen", async () => {
  const { voice } = await import("../../src/line/voice.ts");
  await voice.say("/voice/chapter-10.mp3");
  voice.speed = 1.75;
  await voice.say("/voice/chapter-11.mp3");
  expect(audio.playbackRate).toBe(1.75);
});

test("the end of a recording is told once, when it has truly ended", async () => {
  const { voice } = await import("../../src/line/voice.ts");
  await voice.say("/voice/chapter-10.mp3");
  let told = 0;
  voice.onChange(() => (told += 1));
  audio.ended = true;
  audio.dispatchEvent(new Event("pause"));
  expect([told, voice.saying]).toEqual([0, "/voice/chapter-10.mp3"]);
  audio.dispatchEvent(new Event("ended"));
  expect([told, voice.saying]).toEqual([1, undefined]);
});

test("what begins as soon as a recording ends is not taken for ended too", async () => {
  const { voice } = await import("../../src/line/voice.ts");
  await voice.say("/voice/chapter-10.mp3");
  voice.onChange(() => void (voice.finished && voice.say("/voice/bell.mp3")));
  audio.ended = true;
  for (const event of ["pause", "ended"]) audio.dispatchEvent(new Event(event));
  expect(voice.saying).toBe("/voice/bell.mp3");
});
