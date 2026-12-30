import { type Afloat, ONE_ALTAR } from "@yogananda/core";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";
import written from "../../../../content/stories.yaml?raw";
import { makeBenares } from "../../src/world/land/benares.ts";
import { makeEncinitas } from "../../src/world/land/encinitas.ts";
import { makeGalilee } from "../../src/world/land/galilee.ts";
import { makeHimalaya } from "../../src/world/land/himalaya.ts";
import type { Land, Now } from "../../src/world/land/land.ts";
import { makePuri } from "../../src/world/land/puri.ts";
import { seenFrom } from "../../src/world/window-camera.ts";

const LANDS: Record<string, () => Land> = { jesus: makeGalilee, babaji: makeHimalaya, "lahiri-mahasaya": makeBenares, "sri-yukteswar": makePuri, yogananda: makeEncinitas };
const [DESK, PHONE] = [1.6, 0.46];

/** A land as it stands in a window of this shape, on an evening. */
function seen(master: string, wide: number): { land: Land; now: Now } {
  const land = LANDS[master]!();
  const eye = { x: 0, y: land.fit(wide), far: wide < 0.8 ? 1.15 : 1.5 };
  const now: Now = { time: 60, passed: 0.03, day: 0.1, stars: 0.9, lamps: 1, month: 6, still: 0, feast: false, wide, eye };
  land.step?.(now);
  land.group.updateMatrixWorld();
  return { land, now };
}

describe("the stories in a land", () => {
  const stories = (parse(written) as { master: string; at: string }[]).filter(({ master, at }) => ONE_ALTAR.includes(master) && at !== "picture" && at !== "lamp");
  it.each(stories)("$master has a place for $at", ({ master, at }) => {
    const { land, now } = seen(master, DESK);
    expect(Object.keys(land.spots!(now))).toContain(at);
  });
});

describe("a lamp set in a land", () => {
  const shapes = ONE_ALTAR.flatMap((master) => [DESK, PHONE].map((wide) => ({ master, wide })));
  it.each(shapes)("is in view for $master, in a window $wide as wide as it is high", ({ master, wide }) => {
    const { land, now } = seen(master, wide);
    const offered: Afloat[] = [{ slot: 0, age: 60 }];
    land.burning!(now, offered);
    const { x, y } = seenFrom(land.lampStands!(now, offered)!, now.eye);
    expect(Math.abs(x)).toBeLessThan(wide / 2);
    expect(Math.abs(y)).toBeLessThan(0.5);
  });
});
