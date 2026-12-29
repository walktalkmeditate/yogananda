import { describe, expect, it } from "vitest";
import { type Afloat, lampsAt, OFFERED_AT_MOST, type Offering, setLamp } from "@yogananda/core";
import { SCENES } from "../../src/scenes/index";
import { LIP, type Layout, viewOf } from "../../src/scenes/view";
import { WINDOWS } from "./windows";

const ALONE = ["jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];
const NAV = 24;
/** Windows with so little open scene that eight lamps have to share it. */
const CRAMPED = ["a letterbox", "a corner of the screen"];

const eight = (): Afloat[] => {
  let all: Offering[] = [];
  for (let i = 0; i < OFFERED_AT_MOST; i += 1) all = setLamp(all, "a", i);
  return lampsAt(all, "a", 60_000);
};
/** Lamps let go everywhere, including behind the picture, on the words and off the edge. */
const everywhere: Afloat[] = Array.from({ length: 99 }, (_, i) => ({
  age: 60 * i,
  slot: i % 8,
  where: [0.2 + 0.28 * (i % 9), -0.6 + 0.13 * Math.floor(i / 9)],
}));

const placed = (id: string, layout: Layout, lamps: Afloat[]) => {
  const scene = SCENES[id]!;
  const view = viewOf(scene, layout);
  return lamps.map((lamp) => {
    const [x, y, size] = scene.offered(lamp, view);
    return { x: layout.wide - (scene.width - x) * view.unit, y: y * view.unit + view.horizon, size: size * view.unit, at: [x, y] as const, view };
  });
};

describe.each(ALONE)("a lamp set at %s", (id) => {
  it.each(Object.entries(WINDOWS))("can be seen in %s, wherever it was let go", (_, layouts) => {
    const layout = layouts[id]!;
    const { picture, lamp } = layout;
    for (const { x, y, view } of placed(id, layout, [...eight(), ...everywhere])) {
      expect(x).toBeGreaterThan(8);
      expect(x).toBeLessThan(layout.wide - NAV);
      expect(y).toBeGreaterThan(8);
      expect(y).toBeLessThan(layout.ledge - LIP * view.unit);
      const half = (picture.right - picture.left) / 2;
      const [dx, dy] = [x - picture.left - half, y - picture.top - half];
      const outside = (dy < 0 ? Math.hypot(dx, dy) : Math.abs(dx)) - half;
      expect(outside).toBeGreaterThan(half * 0.21);
      expect(x > lamp.left && x < lamp.right && y > lamp.top && y < lamp.bottom).toBe(false);
    }
  });
  it.each(Object.entries(WINDOWS).filter(([name]) => !CRAMPED.includes(name)))("doesn't stand on another in %s", (_, layouts) => {
    const all = placed(id, layouts[id]!, eight());
    const apart = all.flatMap((a, i) => all.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)));
    expect(Math.min(...apart)).toBeGreaterThan(7);
  });
  it("stays where it was let go, if it can be seen there", () => {
    const where: Record<string, [number, number]> = { jesus: [1.9, 0.08], babaji: [2.1, -0.2], "lahiri-mahasaya": [1.7, 0.16], "sri-yukteswar": [1.8, -0.25], yogananda: [2.0, 0.12] };
    const asked = where[id]!;
    const [{ at }] = placed(id, WINDOWS["a laptop"]![id]!, [{ age: 60, slot: 0, where: asked }]) as [ReturnType<typeof placed>[number]];
    expect(Math.hypot(at[0] - asked[0], at[1] - asked[1])).toBeLessThan(0.012);
  });
});

describe("what a lamp stands on", () => {
  const all = (id: string) => Object.values(WINDOWS).flatMap((layouts) => placed(id, layouts[id]!, [...eight(), ...everywhere]));

  it.each(["jesus", "lahiri-mahasaya", "yogananda"])("is the water at %s", (id) => {
    for (const { at } of all(id)) expect(at[1]).toBeGreaterThan(0);
  });
  it("is the sky at Puri", () => {
    for (const { at } of all("sri-yukteswar")) expect(at[1]).toBeLessThan(-0.05);
  });
  it("is the cliff above the cave at Babaji's", () => {
    for (const { at } of all("babaji")) {
      expect(at[0]).toBeGreaterThan(1.86);
      expect(at[1]).toBeLessThan(0);
    }
  });
});

describe("a lamp set within", () => {
  it.each(Object.entries(WINDOWS))("burns inside the glass in %s", (_, layouts) => {
    const layout = layouts["within"]!;
    for (const { x, y } of placed("within", layout, eight())) {
      expect(x).toBeGreaterThan(layout.picture.left);
      expect(x).toBeLessThan(layout.picture.right);
      expect(y).toBeGreaterThan(layout.picture.top);
      expect(y).toBeLessThan(layout.picture.bottom);
    }
  });
});

describe("a lamp set on the altar of five", () => {
  it.each(Object.entries(WINDOWS))("stands on the ledge between the others in %s", (_, layouts) => {
    const layout = layouts["altar"]!;
    const all = placed("altar", layout, eight());
    for (const { x, y, size } of all) {
      expect(Math.min(...layout.lamps.map((lamp) => Math.abs(lamp - x)))).toBeGreaterThan(size * 0.9);
      expect(x).toBeGreaterThan(layout.lamps[0]!);
      expect(x).toBeLessThan(layout.lamps.at(-1)!);
      expect(y).toBeLessThan(layout.ledge);
    }
    const along = all.map(({ x }) => x).sort((a, b) => a - b);
    expect(Math.min(...along.slice(1).map((x, i) => x - along[i]!))).toBeGreaterThan(14);
  });
});
