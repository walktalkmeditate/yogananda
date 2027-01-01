import type { LatLon } from "@yogananda/core";
import { describe, expect, it } from "vitest";
import { cameraOf, limbToward, onEarth, seenAt, viewBetween, viewBeyond, viewOf, viewOver, type Window } from "../../src/map/view.ts";

const DESK: Window = { wide: 1512, high: 860 };
const PHONE: Window = { wide: 393, high: 852 };
const CAPE: LatLon = [8.08, 77.55];
const [SINDH, ASSAM]: LatLon[] = [[24, 68.2], [27.5, 95.5]];
const CALCUTTA: LatLon = [22.57, 88.36];

/** Where a place is seen in a window, from 0 to 1, counted from its upper left. */
const seen = (at: LatLon, window: Window, view = viewOver(window)): [number, number] => {
  const { x, y } = seenAt(onEarth(at), cameraOf(view, window));
  return [(x + 1) / 2, (1 - y) / 2];
};

describe("all of India", () => {
  it.each([["a desk", DESK], ["a phone", PHONE], ["a phone on its side", { wide: 852, high: 393 }], ["a tablet", { wide: 820, high: 1180 }]])("is in the window of %s", (_, window) => {
    for (const at of [CAPE, SINDH!, ASSAM!]) for (const part of seen(at, window)) expect(part).toBeGreaterThan(0.01), expect(part).toBeLessThan(0.99);
  });
  it("leaves the sea free for words: below it on a phone, and to the right on a desk", () => {
    expect(seen(CAPE, PHONE)[1]).toBeLessThan(0.68);
    expect(seen(CALCUTTA, DESK)[0]).toBeLessThan(0.66);
  });
  it("lies under a strip of sky", () => {
    for (const window of [DESK, PHONE]) {
      const camera = cameraOf(viewOver(window), window);
      const { y } = seenAt(limbToward(camera, 0), camera);
      expect((1 - y) / 2).toBeGreaterThan(0.08);
      expect((1 - y) / 2).toBeLessThan(0.25);
    }
  });
  it("has north above and east on the right", () => {
    const [delhi, madras] = [seen([28.6, 77.2], DESK), seen([13.1, 80.3], DESK)];
    expect(delhi[1]).toBeLessThan(madras[1]);
    expect(seen(CALCUTTA, DESK)[0]).toBeGreaterThan(delhi[0]);
  });
});

describe("the view over one place", () => {
  it("holds it where the words leave it room", () => {
    const [across, down] = seen(CALCUTTA, PHONE, viewOf(CALCUTTA, 0.1, PHONE));
    expect(across).toBeCloseTo(0.5, 2);
    expect(down).toBeGreaterThan(0.2);
    expect(down).toBeLessThan(0.45);
  });
  it("is nearer where another lamp stands close by, so that a finger can tell them apart", () => {
    const serampore: LatLon = [22.75, 88.34];
    const apart = (nearest: number) => {
      const view = viewOf(serampore, nearest, PHONE);
      const [a, b] = [seen(serampore, PHONE, view), seen(CALCUTTA, PHONE, view)];
      return Math.hypot((a[0] - b[0]) * PHONE.wide, (a[1] - b[1]) * PHONE.high);
    };
    expect(apart(0.0032)).toBeGreaterThan(40);
    expect(apart(0.0032)).toBeGreaterThan(apart(0.1) * 2);
  });
});

describe("the view toward a place beyond the snows", () => {
  it("has the edge of the earth across it, and that way in the middle", () => {
    const camera = cameraOf(viewBeyond(-40, DESK), DESK);
    const [{ x, y }, north] = [seenAt(limbToward(camera, -40), camera), seenAt(limbToward(camera, 0), camera)];
    expect(Math.abs(y)).toBeLessThan(0.5);
    expect(x).toBeCloseTo(-0.3, 1);
    expect(north.x).toBeGreaterThan(x);
  });
});

describe("on the way from one view to another", () => {
  const [from, to] = [viewOver(PHONE), viewOf(CALCUTTA, 0.0032, PHONE)];
  it("begins and ends in them", () => {
    expect(viewBetween(from, to, 0)).toEqual(from);
    const end = viewBetween(from, to, 1);
    for (const key of ["lat", "lon", "up", "pitch"] as const) expect(end[key]).toBeCloseTo(to[key], 9);
  });
  it("comes down evenly, however far that is", () => {
    const half = viewBetween(from, to, 0.5).up;
    expect(half).toBeCloseTo(Math.sqrt(from.up * to.up), 9);
  });
});
