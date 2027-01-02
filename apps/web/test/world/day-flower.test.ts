import { DAY_FLOWERS } from "@yogananda/core";
import type { Mesh } from "three";
import { describe, expect, it } from "vitest";
import { DayFlower } from "../../src/world/day-flower.ts";

/** How many points all of it is made of, on the stem and beside it. */
function petalsOf(flower: DayFlower): number {
  let points = 0;
  flower.group.traverse((one) => (points += (one as Mesh).geometry?.getAttribute("position")?.count ?? 0));
  return points;
}

describe("the flower of the day", () => {
  it("loses its petals one after another in the evening", () => {
    const flower = new DayFlower();
    flower.become("rose", 3, 0);
    const came = Array.from({ length: 200 }, (_, i) => flower.become("rose", 3, (i + 1) / 200)).filter(Boolean);
    expect(came.length).toBeGreaterThan(15);
  });
  it("keeps every petal that has fallen beside it", () => {
    const flower = new DayFlower();
    flower.become("lotus", 5, 0);
    const whole = petalsOf(flower);
    flower.become("lotus", 5, 0.6);
    expect(petalsOf(flower)).toBe(whole);
  });
  it("sheds none when it is a new one that is already bare", () => {
    const flower = new DayFlower();
    flower.become("marigold", 7, 1);
    expect(flower.become("hibiscus", 8, 0.5)).toBe(false);
  });
  it("lies there in every kind", () => {
    for (const name of DAY_FLOWERS) expect(() => new DayFlower().become(name, 1, 0.3), name).not.toThrow();
  });
});
