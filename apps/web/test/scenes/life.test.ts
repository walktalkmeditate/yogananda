import { describe, expect, it } from "vitest";
import { KINDS, boxOf } from "../../src/scenes/creatures";
import { SCENES } from "../../src/scenes/index";
import type { Creature, Glimmer, Living } from "../../src/scenes/life";
import { FRAME, type Layout, viewOf } from "../../src/scenes/view";
import { WINDOWS } from "./windows";

const ALIVE = ["altar", "jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];
/** Too little of the scene shows in these to promise anything. */
const TOO_SMALL = ["a letterbox", "a corner of the screen"];
const HOURS = { noon: { day: 1, stars: 0 }, night: { day: 0.05, stars: 1 } };

const lifeAt = (id: string, layout: Layout, since: number, sky: { day: number; stars: number }, month = 1): Living => {
  const scene = SCENES[id]!;
  return scene.life!({ view: viewOf(scene, layout), since, here: Math.min(1, since / 2), time: 40 + since, month, ...sky });
};
const all = ({ creatures = [], lights = [] }: Living): (Creature | Glimmer)[] => [...creatures, ...lights.filter(({ bright }) => bright > 0.1)];

describe.each(ALIVE)("what comes to %s", (id) => {
  const windows = Object.entries(WINDOWS).filter(([name]) => !TOO_SMALL.includes(name));
  const cases = windows.flatMap(([name, layouts]) => Object.entries(HOURS).map(([hour, sky]) => [name, hour, layouts[id]!, sky] as const));

  it.each(cases)("can be seen within a minute in %s at %s", (_, __, layout, sky) => {
    const scene = SCENES[id]!;
    const view = viewOf(scene, layout);
    const open = ({ x, y }: { x: number; y: number }) => {
      const at = { x: layout.wide - (scene.width - x) * view.unit, y: y * view.unit + view.horizon };
      const behind = layout.pictures.some((picture) => {
        const half = (picture.right - picture.left) / 2;
        const [dx, dy] = [at.x - picture.left - half, at.y - picture.top - half];
        return at.y < picture.bottom && (dy < 0 ? Math.hypot(dx, dy) : Math.abs(dx)) < half * (1 + 2 * FRAME);
      });
      return at.x > 4 && at.x < layout.wide - 4 && at.y > 4 && at.y < layout.ledge && !behind;
    };
    let seen = 0;
    for (let since = 0; since < 60; since += 0.25) if (all(lifeAt(id, layout, since, sky)).some(open)) seen += 0.25;
    expect(seen).toBeGreaterThan(3);
  });
  it("hasn't come yet at the first moment", () => {
    expect(all(lifeAt(id, WINDOWS["a laptop"]![id]!, 0, HOURS.night))).toEqual([]);
  });
});

describe("what comes in its season", () => {
  const kinds = (id: string, month: number, sky = HOURS.noon) => {
    const seen = new Set<string>();
    for (let since = 0; since < 60; since += 0.25) lifeAt(id, WINDOWS["a laptop"]![id]!, since, sky, month).creatures?.forEach(({ kind }) => seen.add(kind));
    return [...seen];
  };
  it("is a whale off Encinitas in January", () => {
    expect(kinds("yogananda", 1)).toEqual(expect.arrayContaining(["whale", "fluke"]));
  });
  it("is dolphins off Encinitas in July", () => {
    expect(kinds("yogananda", 7)).toEqual(["sea-dolphin"]);
  });
  it("is a turtle at Puri on a March night, and not on an August one", () => {
    expect(kinds("sri-yukteswar", 3, HOURS.night)).toContain("turtle");
    expect(kinds("sri-yukteswar", 8, HOURS.night)).toEqual([]);
  });
  it("is sanderlings at Puri by day", () => {
    expect(kinds("sri-yukteswar", 3)).toContain("sanderling");
  });
});

describe("a leap", () => {
  const leaps = (id: string) => {
    const seen: Creature[] = [];
    for (let since = 0; since < 30; since += 0.05) seen.push(...(lifeAt(id, WINDOWS["a laptop"]![id]!, since, HOURS.noon, 7).creatures ?? []));
    return seen;
  };
  it.each(["jesus", "lahiri-mahasaya", "yogananda"])("starts nose up and ends nose down at %s", (id) => {
    const turns = leaps(id).map(({ turn }) => turn);
    expect(Math.min(...turns)).toBeLessThan(-0.3);
    expect(Math.max(...turns)).toBeGreaterThan(0.3);
  });
  it("breaks the water once going out and once coming back", () => {
    const splashes = new Set<number>();
    for (let since = 0; since < 6.9; since += 0.05) {
      const { splash } = lifeAt("jesus", WINDOWS["a laptop"]!["jesus"]!, since, HOURS.noon);
      if (splash) splashes.add(splash.number);
    }
    expect(splashes.size).toBe(2);
  });
});

describe("the sheet of creatures", () => {
  it("has a box for each, and no two share one", () => {
    const boxes = KINDS.map((kind) => boxOf(kind).join());
    expect(new Set(boxes).size).toBe(KINDS.length);
    for (const kind of KINDS) {
      const [left, top, width, height] = boxOf(kind);
      expect(left + width).toBeLessThanOrEqual(1);
      expect(top + height).toBeLessThanOrEqual(1);
    }
  });
});
