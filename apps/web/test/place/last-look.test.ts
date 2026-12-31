import { describe, expect, it } from "vitest";
import { type Look, showLastLook, stretchOf } from "../../src/place/last-look.ts";

const HOUR = 3_600_000;
const taken = new Date(2027, 0, 10, 7, 0).getTime();
const morning: Look = { key: "altar waits", place: "altar", wide: 1512, high: 860, from: 6.4, to: 7.6, at: taken, ends: taken + 72 * HOUR, tended: null };

/** What the page shows first, for someone who comes now. */
function first({ looks = [morning], now = taken + 24 * HOUR, wide = 1512, tended = null, place = "altar", search = "" }: { looks?: Look[]; now?: number; wide?: number; tended?: string | null; place?: string; search?: string } = {}): string | undefined {
  const kept: Record<string, string | null> = { looks: JSON.stringify(looks), "look altar waits": "the altar as it was", "altar.tended": tended };
  let shown: string | undefined;
  showLastLook(place, { recall: (key) => kept[key] ?? null, now: new Date(now), wide, high: 860, search, show: (picture) => (shown = picture) });
  return shown;
}

describe("the altar as it last looked", () => {
  it("is what someone sees first who comes again at that hour", () => {
    expect(first()).toBe("the altar as it was");
  });
  it("isn't shown at another hour, when the sky is different", () => {
    expect(first({ now: taken + 29 * HOUR })).toBeUndefined();
  });
  it("isn't shown in a window of another shape", () => {
    expect(first({ wide: 1200 })).toBeUndefined();
  });
  it("isn't shown once the lamps have been lit that were waiting then", () => {
    expect(first({ tended: '"2027-01-11"' })).toBeUndefined();
  });
  it("isn't shown when its day is over, for the lamps have gone out", () => {
    expect(first({ looks: [{ ...morning, ends: taken + 20 * HOUR }] })).toBeUndefined();
  });
  it("isn't shown at another place", () => {
    expect(first({ place: "jesus" })).toBeUndefined();
  });
  it("isn't shown to someone who asked to see another hour or day", () => {
    expect(first({ search: "?hour=20" })).toBeUndefined();
  });
  it("isn't missed when the device keeps nothing, or something broken", () => {
    let shown = false;
    showLastLook("altar", { recall: () => "{", now: new Date(taken), wide: 1512, high: 860, search: "", show: () => (shown = true) });
    expect(shown).toBe(false);
  });
});

describe("how long the sky looks the same", () => {
  it("is the whole of the day, or of the night, when the sun is high or gone", () => {
    expect([stretchOf(12, 12.5), stretchOf(23, 23.5), stretchOf(2, 2.5)]).toEqual([[8.5, 16.5], [20.5, 28.5], [-3.5, 4.5]]);
  });
  it("is only a while around sunrise and sunset", () => {
    expect(stretchOf(6, 7)).toEqual([6.4, 7.6]);
  });
});
