import type { Kept, Saved } from "@yogananda/core";
import { expect, test } from "vitest";
import { changed, type LetGo, readSpare, type Spare, spareOf, takenIn } from "../../src/phone/spare.ts";

const NOW = Date.UTC(2027, 0, 1);
const saved = (text: string, on = NOW - 5000): Saved => ({ at: ["1.1"], text, kind: "sentence", from: "Chapter 1", on });
const sat = (at: number) => ({ at, minutes: 20, ahead: 0 });
const kept = (some: Partial<Kept> = {}): Kept => ({ saves: [], saints: [], finished: [], sats: [], settings: {}, ...some });
const spare = (by: string, of: Kept, { at = NOW, letGo = {} }: { at?: number; letGo?: LetGo } = {}): Spare => readSpare(spareOf(of, letGo, { by, at }))!;
const STILL = saved("Be still.");

test("an app that was put back takes in all that its spare holds, and how things were set", () => {
  const before = kept({ saves: [STILL], sats: [sat(NOW)], settings: { speed: 1.25 } });
  expect(takenIn(kept(), {}, [spare("old", before)], undefined).all).toEqual(before);
});
test("what an app wrote itself isn't taken in again", () => {
  expect(takenIn(kept(), {}, [spare("here", kept({ saves: [STILL] }))], { by: "here", at: NOW }).all).toEqual(kept());
});
test("a phone that was restored from an older backup takes in what it wrote since", () => {
  const since = spare("here", kept({ sats: [sat(1), sat(2)] }), { at: NOW + 1000 });
  expect(takenIn(kept({ sats: [sat(1)] }), {}, [since], { by: "here", at: NOW }).all.sats).toHaveLength(2);
});
test("what was done on another of their phones is added", () => {
  const all = takenIn(kept({ sats: [sat(NOW)] }), {}, [spare("there", kept({ sats: [sat(NOW + 86_400_000)] }))], { by: "here", at: NOW }).all;
  expect(all.sats).toHaveLength(2);
});
test("how this phone is set stays, whatever another one of theirs is set to", () => {
  const all = takenIn(kept({ settings: { sideways: false } }), {}, [spare("there", kept({ sats: [sat(NOW)], settings: { sideways: true, speed: 1.5 } }))], { by: "here", at: NOW }).all;
  expect(all.settings).toEqual({ sideways: false, speed: 1.5 });
});
test("what was let go of since the last spare is written down", () => {
  const letGo = changed(spare("here", kept({ saves: [STILL], sats: [sat(1)] })), kept({ sats: [sat(1)] }), {}, NOW + 9);
  expect(Object.values(letGo)).toEqual([{ on: NOW + 9, isGone: true }]);
});
test("what was let go of on one phone goes from the other as well, and doesn't come back from there", () => {
  const both = kept({ saves: [STILL], sats: [sat(1), sat(2)] });
  const here = kept({ sats: [sat(2)] });
  const letGo = changed(spare("here", both), here, {}, NOW + 9);
  const there = takenIn(both, {}, [spare("here", here, { at: NOW + 9, letGo })], { by: "there", at: NOW });
  expect(there.all).toEqual(here);
  expect(takenIn(here, letGo, [spare("there", both, { at: NOW + 20 })], { by: "here", at: NOW + 9 }).all).toEqual(here);
});
test("words that are saved again after they were let go of stay", () => {
  const letGo = changed(spare("here", kept({ saves: [STILL] })), kept(), {}, NOW);
  const again = kept({ saves: [{ ...STILL, on: NOW + 50 }] });
  expect(takenIn(kept(), letGo, [spare("there", again, { at: NOW + 60 })], { by: "here", at: NOW }).all).toEqual(again);
});
test("a note that was let go of doesn't come back, and the words it was on stay", () => {
  const noted = kept({ saves: [{ ...STILL, note: { words: "So still.", on: NOW - 10 } }] });
  const bare = kept({ saves: [STILL] });
  const letGo = changed(spare("here", noted), bare, {}, NOW);
  expect(takenIn(bare, letGo, [spare("there", noted, { at: NOW + 20 })], { by: "here", at: NOW }).all).toEqual(bare);
});
test("a sitting that was taken out and put back is there again on both", () => {
  const whole = kept({ sats: [sat(1)] });
  const gone = changed(spare("here", whole), kept(), {}, NOW);
  const back = changed(spare("here", kept(), { letGo: gone }), whole, gone, NOW + 10);
  expect(takenIn(kept(), gone, [spare("here", whole, { at: NOW + 10, letGo: back })], { by: "there", at: NOW }).all).toEqual(whole);
});
test("a spare that can't be read is none", () => {
  expect(["", "{", "[]", '{"by":"x"}', '{"by":"x","at":1,"copy":"{}","letGo":{}}'].map(readSpare)).toEqual(Array(5).fill(undefined));
});
