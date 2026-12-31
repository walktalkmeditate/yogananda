import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { keep, recall } from "../../src/altar/keep.ts";

const HOLDS = 100;
let shelf: Map<string, string>;

beforeEach(() => {
  shelf = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => shelf.get(key) ?? null,
    removeItem: (key: string) => void shelf.delete(key),
    setItem(key: string, value: string) {
      const others = [...shelf].filter(([other]) => other !== key).reduce((sum, [other, kept]) => sum + other.length + kept.length, 0);
      if (others + key.length + value.length > HOLDS) throw new Error("full");
      shelf.set(key, value);
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

it("lets go of how the altar looked when there is no room for what it remembers", () => {
  shelf.set("looks", '[{"key":"altar lit"}]');
  shelf.set("look altar lit", "a picture".repeat(6));
  keep("tended", "2027-01-10");
  expect(recall("tended", "")).toBe("2027-01-10");
  expect([...shelf.keys()]).toEqual(["altar.tended"]);
});
it("goes on without what there is no room for at all", () => {
  expect(() => keep("saves", "a long note".repeat(20))).not.toThrow();
});
