import type { Kept, Saved } from "@yogananda/core";
import { expect, test } from "vitest";
import { spareOf, takenIn } from "../../src/phone/spare.ts";

const saved = (text: string, on: number): Saved => ({ at: ["1.1"], text, kind: "sentence", from: "Chapter 1", on });
const sat = (at: number) => ({ at, minutes: 20, ahead: 0 });
const kept = (some: Partial<Kept> = {}): Kept => ({ saves: [], saints: [], finished: [], sats: [], settings: {}, ...some });
const NOW = Date.UTC(2027, 0, 1);

test("an app that was put back takes in all that its spare holds, and how things were set", () => {
  const before = kept({ saves: [saved("Be still.", 1)], sats: [sat(NOW)], settings: { speed: 1.25 } });
  expect(takenIn(kept(), [spareOf(before, "old")!], undefined)).toEqual(before);
});
test("what somebody has let go of doesn't come back from their own spare", () => {
  const spare = spareOf(kept({ saves: [saved("Be still.", 1)] }), "here")!;
  expect(takenIn(kept(), [spare], "here")).toEqual(kept());
});
test("what was done on another of their phones is added", () => {
  const all = takenIn(kept({ sats: [sat(NOW)] }), [spareOf(kept({ sats: [sat(NOW + 86_400_000)] }), "there")!], "here");
  expect(all.sats).toHaveLength(2);
});
test("how this phone is set stays, whatever another one of theirs is set to", () => {
  const all = takenIn(kept({ settings: { sideways: false } }), [spareOf(kept({ sats: [sat(NOW)], settings: { sideways: true, speed: 1.5 } }), "there")!], "here");
  expect(all.settings).toEqual({ sideways: false, speed: 1.5 });
});
test("a spare that can't be read changes nothing", () => {
  expect(takenIn(kept({ saints: [3], finished: [3] }), ["", "{", "[]", '{"by":"x"}', '{"by":"x","copy":"{}"}'], undefined)).toEqual(kept({ saints: [3], finished: [3] }));
});
test("there is no spare of nothing", () => expect(spareOf(kept(), "here")).toBeUndefined());
test("a spare of the same things is the same", () => expect(spareOf(kept({ saints: [3] }), "here")).toBe(spareOf(kept({ saints: [3] }), "here")));
