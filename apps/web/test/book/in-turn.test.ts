import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InTurn } from "../../src/book/in-turn.ts";

const SOON = 1000;
const LONG = 8000;

function stage({ isStill = false } = {}) {
  const answers = new Map<string, (thing: string | undefined) => void>();
  const seen: string[] = [];
  const looks = { at: false };
  const inTurn = new InTurn<string>({
    ready: (id) => new Promise((ok) => answers.set(id, ok)),
    show: (thing) => seen.push(thing),
    letGo: () => seen.push("-"),
    isLookedAt: () => looks.at,
    still: () => isStill,
  });
  const say = async (id: string, thing: string | undefined): Promise<void> => {
    answers.get(id)!(thing);
    await vi.advanceTimersByTimeAsync(0);
  };
  return { inTurn, seen, looks, answer: (id: string) => say(id, id), refuse: (id: string) => say(id, undefined) };
}

describe("things shown in turn", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("come once the light has rested, one after the other, and begin again", async () => {
    const { inTurn, seen, answer } = stage();
    inTurn.call(["beads", "snows"]);
    await vi.advanceTimersByTimeAsync(SOON);
    await answer("beads");
    await vi.advanceTimersByTimeAsync(LONG);
    await answer("snows");
    await vi.advanceTimersByTimeAsync(LONG);
    await answer("beads");
    expect(seen).toEqual(["-", "beads", "-", "snows", "-", "beads"]);
  });
  it("aren't shown when the light has gone on while they were made ready", async () => {
    const { inTurn, seen, answer } = stage();
    inTurn.call(["lion", "cobra"]);
    await vi.advanceTimersByTimeAsync(SOON);
    inTurn.call(["stone"]);
    await answer("lion");
    await vi.advanceTimersByTimeAsync(SOON);
    await answer("stone");
    await vi.advanceTimersByTimeAsync(LONG * 2);
    expect(seen).toEqual(["-", "-", "stone"]);
  });
  it("wait for the light to rest again when it goes on and comes back at once", async () => {
    const { inTurn, seen, answer } = stage();
    inTurn.call(["lion"]);
    await vi.advanceTimersByTimeAsync(SOON);
    inTurn.call(["stone"]);
    inTurn.call(["lion"]);
    await answer("lion");
    expect(seen).toEqual(["-", "-", "-"]);
  });
  it("stay while someone looks at them", async () => {
    const { inTurn, seen, looks, answer } = stage();
    inTurn.call(["beads", "snows"]);
    await vi.advanceTimersByTimeAsync(SOON);
    await answer("beads");
    looks.at = true;
    await vi.advanceTimersByTimeAsync(LONG * 2);
    expect(seen).toEqual(["-", "beads"]);
  });
  it("don't change by themselves for someone who asked for less motion", async () => {
    const { inTurn, seen, answer } = stage({ isStill: true });
    inTurn.call(["beads", "snows"]);
    await vi.advanceTimersByTimeAsync(0);
    await answer("beads");
    await vi.advanceTimersByTimeAsync(LONG * 2);
    expect(seen).toEqual(["-", "beads"]);
  });
  it("are left out when they can't be had", async () => {
    const { inTurn, seen, refuse } = stage();
    inTurn.call(["beads"]);
    await vi.advanceTimersByTimeAsync(SOON);
    await refuse("beads");
    expect(seen).toEqual(["-"]);
  });
});
