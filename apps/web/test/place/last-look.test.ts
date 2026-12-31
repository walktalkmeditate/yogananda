import { placeOfZone, skyHour } from "@yogananda/core";
import { describe, expect, it } from "vitest";
import { endOf, type Look, showLastLook, stretchOf } from "../../src/place/last-look.ts";

const HOUR = 3_600_000;
const taken = new Date(2027, 0, 10, 7, 0).getTime();
const morning: Look = { key: "altar waits", place: "altar", wide: 1512, high: 860, from: 6.4, to: 7.6, ends: taken + 72 * HOUR, waits: true };
const lit: Look = { ...morning, waits: false };

interface Comes {
  looks?: Look[];
  now?: number;
  wide?: number;
  tended?: string;
  lamps?: { master: string; at: number }[];
  place?: string;
  search?: string;
}

/** What the page shows first, for someone who comes now. */
function first({ looks = [morning], now = taken + 24 * HOUR, wide = 1512, tended, lamps, place = "altar", search = "" }: Comes = {}): string | undefined {
  const kept: Record<string, unknown> = { looks, "altar.tended": tended, "altar.lamps": lamps };
  let shown: string | undefined;
  showLastLook(place, {
    recall: (key) => (key === "look altar waits" ? "the altar as it was" : kept[key] === undefined ? null : JSON.stringify(kept[key])),
    now: new Date(now),
    wide,
    high: 860,
    search,
    begins: 4,
    burns: 12 * HOUR,
    show: (picture) => (shown = picture),
  });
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
  it("isn't shown with waiting lamps once they have been lit today", () => {
    expect(first({ tended: "2027-01-11" })).toBeUndefined();
  });
  it("is shown with waiting lamps on the morning after they were lit", () => {
    expect(first({ tended: "2027-01-10" })).toBe("the altar as it was");
  });
  it("isn't shown with burning lamps after they have gone out at four in the morning", () => {
    const night = { ...lit, from: 20, to: 28 };
    const late = (minutes: number) => new Date(2027, 0, 11, 3, minutes).getTime();
    expect([late(50), late(70)].map((now) => first({ looks: [night], tended: "2027-01-10", now }))).toEqual(["the altar as it was", undefined]);
  });
  it("isn't shown once the altar is dressed otherwise", () => {
    expect(first({ looks: [{ ...morning, ends: taken + 20 * HOUR }] })).toBeUndefined();
  });
  it("isn't shown while a lamp burns there that someone set, for it isn't in the picture", () => {
    const now = taken + 24 * HOUR;
    const setAt = (hoursAgo: number, master = "altar") => first({ now, lamps: [{ master, at: now - hoursAgo * HOUR }] });
    expect([setAt(1), setAt(13), setAt(1, "jesus")]).toEqual([undefined, "the altar as it was", "the altar as it was"]);
  });
  it("isn't shown at another place", () => {
    expect(first({ place: "jesus" })).toBeUndefined();
  });
  it("isn't shown to someone who asked to see another hour or day", () => {
    expect(first({ search: "?hour=20" })).toBeUndefined();
  });
  it("isn't missed when the device keeps nothing, or something broken", () => {
    let shown = false;
    showLastLook("altar", { recall: () => "{", now: new Date(taken), wide: 1512, high: 860, search: "", begins: 4, burns: 12 * HOUR, show: () => (shown = true) });
    expect(shown).toBe(false);
  });
});

describe("how long the sky looks the same", () => {
  /** Where the sun always rises at six. */
  const even = (now: Date): number => now.getHours() + now.getMinutes() / 60;
  const at = (hours: number, minutes = 0): Date => new Date(2027, 0, 10, hours, minutes);
  it("is the whole of the day, or of the night, when the sun is high or gone", () => {
    expect([stretchOf(even, at(12)), stretchOf(even, at(23)), stretchOf(even, at(2))]).toEqual([[8, 16], [20, 28], [-4, 4]]);
  });
  it("is only a while around sunrise and sunset", () => {
    const [from, to] = stretchOf(even, at(6));
    expect([from, to].map((hour) => Math.round(hour * 10) / 10)).toEqual([5.4, 6.6]);
  });
  it("ends before the sun goes down in a short winter day", () => {
    const london = placeOfZone("Europe/London")!;
    /* The clock of whoever runs this may be another than London's, so everything is counted from the hour it is there. */
    const now = new Date(Date.UTC(2026, 11, 28, 9, 25));
    const clock = now.getHours() + now.getMinutes() / 60;
    const [, to] = stretchOf((when) => skyHour(when, london), now);
    const sunset = clock + (15 + 58 / 60 - (9 + 25 / 60));
    expect(to).toBeLessThan(sunset);
  });
});

describe("how long an altar is dressed the same", () => {
  const evening = new Date(2027, 0, 3, 21, 0);
  it("is until midnight before Yogananda's birthday", () => {
    expect(new Date(endOf("yogananda", new Date(2027, 0, 4, 21, 0)))).toEqual(new Date(2027, 0, 5));
  });
  it("is no longer than three days", () => {
    expect(endOf("within", evening)).toBe(evening.getTime() + 72 * HOUR);
  });
});
