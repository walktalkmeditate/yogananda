import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { isKept, isOnItsWay, keepChapter, keptAddress, keptChapters } from "../../src/book/keeping.ts";
import { heardAt } from "../../src/sound/from.ts";
import type { Recorded } from "../../src/phone/phone.ts";

const MADE = "00112233445566aa";
const chapter = (number: number, made = MADE) => ({ address: `/voice/chapter-${number}.mp3`, seconds: 600, made });
let here: Recorded[];
let steps: number[];
const letGoOf = vi.fn(async (address: string) => void (here = here.filter((one) => one.address !== address)));

beforeEach(() => {
  here = [];
  steps = [];
  vi.stubGlobal("phone", {
    from: "https://yogananda.app",
    recordings: async () => {
      for (const one of here) if (one.share < 1) one.share = steps.shift() ?? one.share;
      if (here.some(({ share }) => Number.isNaN(share))) here = [];
      return here.map((one) => ({ ...one }));
    },
    fetchRecording: async (address: string, made: string) => void here.push({ address, made, share: 0, at: `https://localhost/_capacitor_file_${address}` }),
    letGoOf,
  });
});
afterEach(() => vi.unstubAllGlobals());

test("a chapter that the phone has fetched is heard from there, and so are its flames", async () => {
  steps = [0.5, 1];
  const came: number[] = [];
  await keepChapter(chapter(3), "/book/3/", Promise.resolve([]), (share) => came.push(share));
  expect(came).toEqual([0.5, 1]);
  expect(["mp3", "json"].map((kind) => heardAt(keptAddress(`/voice/chapter-3.${kind}`)))).toEqual(["mp3", "json"].map((kind) => `https://localhost/_capacitor_file_/voice/chapter-3.${kind}`));
});
test("a chapter that breaks off isn't kept", async () => {
  steps = [0.5, NaN];
  await expect(keepChapter(chapter(4), "/book/4/", Promise.resolve([]), () => undefined)).rejects.toThrow("didn't come");
});
test("a recording that was made anew since is let go", async () => {
  here = [{ address: "/voice/chapter-5.mp3", made: "ffffffffffffffff", share: 1, at: "" }];
  expect(await isKept(chapter(5))).toBe(false);
  expect(letGoOf).toHaveBeenCalledWith("/voice/chapter-5.mp3");
});
test("one that is still coming is on its way, and not among the kept ones", async () => {
  here = [
    { address: "/voice/chapter-6.mp3", made: MADE, share: 0.2, at: "" },
    { address: "/voice/chapter-7.mp3", made: MADE, share: 1, at: "" },
  ];
  expect([await isOnItsWay(chapter(6)), await isOnItsWay(chapter(7)), await keptChapters()]).toEqual([true, false, [7]]);
});
