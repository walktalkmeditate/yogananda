import { describe, expect, it } from "vitest";
import { backup, merged, readBackup } from "../src/backup.ts";
import { noteOn, reach, write } from "../src/notes.ts";
import { gathered, holding, isChanged, type Left, offeredAs } from "../src/offered.ts";
import type { Saved } from "../src/saves.ts";

const sentence = (n: number): Omit<Saved, "on"> => ({ at: [`aoay.1946.ch12.b1.u${n}`], text: `Sentence ${n}.`, kind: "sentence", from: "Chapter 12" });
const one = sentence(1);
const offered = { key: "k".repeat(43), name: "Asha", on: 5 };
const saves = offeredAs(write([], one, { words: "It taught me patience.", sign: "kites" }, 5), one, offered);

describe("a note that was offered", () => {
  it("knows it, and is otherwise as it was", () => {
    expect(noteOn(saves, one)).toEqual({ words: "It taught me patience.", sign: "kites", on: 5, offered });
  });
  it("can be taken back", () => {
    expect(noteOn(offeredAs(saves, one, undefined), one)).toEqual({ words: "It taught me patience.", sign: "kites", on: 5 });
  });
  it("is still offered once its words change, and says that they have", () => {
    const note = noteOn(write(saves, one, { words: "And hope." }, 9), one)!;
    expect([isChanged(noteOn(saves, one)!), note.offered, isChanged(note)]).toEqual([false, offered, true]);
  });
  it("is still offered once it is about more sentences", () => {
    const both = reach([one, sentence(2)]);
    expect(noteOn(write(saves, both, { words: "And hope." }, 9, one), both)?.offered).toEqual(offered);
  });
  it("is found by its key, whatever it is about by now", () => {
    const both = reach([one, sentence(2)]);
    const moved = write(saves, both, { words: "And hope." }, 9, one);
    expect([holding(moved, offered.key)?.at, holding(moved, "another")]).toEqual([both.at, undefined]);
  });
  it("isn't removed, because only this device can take it back", () => {
    expect(write(saves, one, { words: "" }, 9)).toEqual(saves);
  });
  it("is still offered after a copy of it is brought back", () => {
    const back = readBackup(backup({ saves, saints: [], finished: [], sats: [], settings: {} }, 0))!;
    expect(back.saves).toEqual(saves);
  });
  it.each(["short", "k".repeat(65), `${"k".repeat(42)}/`])("isn't an offering with a key that the site never makes: %s", (key) => {
    const file = backup({ saves: offeredAs(saves, one, { ...offered, key }), saints: [], finished: [], sats: [], settings: {} }, 0);
    expect(noteOn(readBackup(file)!.saves, one)).toEqual({ words: "It taught me patience.", sign: "kites", on: 5 });
  });
  it("is still offered when a newer copy of it comes from another device", () => {
    const newer = write([], one, { words: "Written on the phone." }, 9);
    expect(noteOn(merged({ saves, saints: [], finished: [], sats: [], settings: {} }, { saves: newer, saints: [], finished: [], sats: [], settings: {} }).saves, one)).toEqual({ words: "Written on the phone.", on: 9, offered });
  });
  it("can be taken back from any device that a copy of it is brought to", () => {
    const here = write([], one, { words: "It taught me patience.", sign: "kites" }, 5);
    expect(noteOn(merged({ saves: here, saints: [], finished: [], sats: [], settings: {} }, { saves, saints: [], finished: [], sats: [], settings: {} }).saves, one)?.offered).toEqual(offered);
  });
  it("keeps the key that is here when another device offered the same note too", () => {
    const newer = offeredAs(write([], one, { words: "Written on the phone." }, 9), one, { ...offered, key: "p".repeat(43), on: 9 });
    expect(noteOn(merged({ saves, saints: [], finished: [], sats: [], settings: {} }, { saves: newer, saints: [], finished: [], sats: [], settings: {} }).saves, one)).toMatchObject({ words: "Written on the phone.", offered });
  });
  it("knows that it was offered again on another device", () => {
    const again = { ...offered, on: 9 };
    const newer = offeredAs(write([], one, { words: "Written on the phone." }, 9), one, again);
    expect(noteOn(merged({ saves, saints: [], finished: [], sats: [], settings: {} }, { saves: newer, saints: [], finished: [], sats: [], settings: {} }).saves, one)?.offered).toEqual(again);
  });
  it.each([[{ key: 4 }], ["yes"], [{ key: "k", name: "Asha" }]])("isn't believed from a damaged copy: %j", (damaged) => {
    const file = backup({ saves, saints: [], finished: [], sats: [], settings: {} }, 0).replace(/"offered": \{[^}]*\}/, `"offered": ${JSON.stringify(damaged)}`);
    expect(noteOn(readBackup(file)!.saves, one)).toEqual({ words: "It taught me patience.", sign: "kites", on: 5 });
  });
});

describe("what others left", () => {
  const left = (id: string, ...at: string[]): Left => ({ id, at, words: id, name: "Asha", sign: "" });
  it("is gathered by the words it is about, in the order it was left", () => {
    expect(gathered([left("a", "u1"), left("b", "u1", "u2"), left("c", "u1")], []).map((some) => some.map(({ id }) => id))).toEqual([["a", "c"], ["b"]]);
  });
  it("leaves out what is one's own", () => {
    expect(gathered([left("a", "u1"), left("b", "u2")], ["a"]).flat().map(({ id }) => id)).toEqual(["b"]);
  });
});
