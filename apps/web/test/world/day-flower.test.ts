import { DAY_FLOWERS, type DayFlowerName } from "@yogananda/core";
import type { BufferAttribute, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { DayFlower } from "../../src/world/day-flower.ts";

/** How many points all of it is made of, on the stem and beside it. */
function petalsOf(flower: DayFlower): number {
  let points = 0;
  flower.group.traverse((one) => (points += (one as Mesh).geometry?.getAttribute("position")?.count ?? 0));
  return points;
}

/** Its petals on the stem: where they are in the bud, where once they are open, and when each begins to. */
function headOf(name: DayFlowerName): { bud: BufferAttribute; open: BufferAttribute; when: number[] } {
  const flower = new DayFlower();
  flower.become(name, 3, 0);
  let head: Mesh | undefined;
  flower.group.traverse((one) => (one as Mesh).geometry?.getAttribute("aBud") && (head = one as Mesh));
  const [bud, open, from] = ["aBud", "position", "aFrom"].map((name) => head!.geometry.getAttribute(name) as BufferAttribute) as [BufferAttribute, BufferAttribute, BufferAttribute];
  return { bud, open, when: Array.from({ length: from.count }, (_, i) => from.getW(i)) };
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
  it("is narrow in bud, and has a wide face once it is open", () => {
    const wide = (spots: BufferAttribute): number => Math.max(...Array.from({ length: spots.count }, (_, i) => Math.hypot(spots.getX(i), spots.getY(i))));
    for (const name of DAY_FLOWERS) {
      const { bud, open } = headOf(name);
      expect(wide(bud), name).toBeLessThan(wide(open) * 0.62);
    }
  });
  it("opens its petals one after another", () => {
    for (const name of DAY_FLOWERS) expect(new Set(headOf(name).when).size, name).toBeGreaterThan(5);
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
