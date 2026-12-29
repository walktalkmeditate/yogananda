import { describe, expect, it } from "vitest";
import { SCENES } from "../../src/scenes/index";
import { MOON_SIZE, moonIn } from "../../src/scenes/standing";
import { type Layout, viewOf } from "../../src/scenes/view";
import { WINDOWS } from "./windows";

const UNDER_THE_SKY = ["altar", "jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];

/** The top of the carved stone screen behind the five, as the shader draws it. */
const skyline = ({ wide, picture, pictures }: Layout, x: number) => {
  const across = picture.right - picture.left;
  const middle = (picture.left + picture.right) / 2;
  const [left, right] = [Math.min(...pictures.map((one) => one.left)), Math.max(...pictures.map((one) => one.right))];
  const half = Math.min((right - left) / 2 + across * 0.4, wide / 2 - across * 0.03);
  const away = Math.abs(x - middle) / half;
  if (away > 1) return Infinity;
  const shoulder = Math.min(1, Math.max(0, (away - 0.55) / 0.45));
  return picture.top - across * 0.98 + across * (0.52 * (1 - Math.exp(-away * 5.5)) + 0.16 * away + 0.75 * (1 - Math.sqrt(1 - shoulder ** 2)));
};

describe("the moon over the altar of five", () => {
  it.each(Object.entries(WINDOWS))("isn't behind the stone screen in %s", (_, layouts) => {
    const layout = layouts["altar"]!;
    const scene = SCENES["altar"]!;
    const view = viewOf(scene, layout);
    const [x, y] = moonIn(scene.moon!, view);
    const at = { x: layout.wide - (scene.width - x) * view.unit, y: y * view.unit + view.horizon };
    const radius = MOON_SIZE * layout.high;
    for (const side of [-0.7, 0, 0.7]) {
      const lower = at.y + radius * Math.sqrt(1 - side ** 2);
      expect(lower).toBeLessThan(skyline(layout, at.x + side * radius));
    }
  });
});

describe.each(UNDER_THE_SKY)("the moon at %s", (id) => {
  it.each(Object.entries(WINDOWS))("is whole and in the open in %s", (_, layouts) => {
    const layout = layouts[id]!;
    const scene = SCENES[id]!;
    const view = viewOf(scene, layout);
    const [x, y] = moonIn(scene.moon!, view);
    const at = { x: layout.wide - (scene.width - x) * view.unit, y: y * view.unit + view.horizon };
    const radius = MOON_SIZE * layout.high;
    expect(at.x - radius).toBeGreaterThan(4);
    expect(at.x + radius).toBeLessThan(layout.wide - 30);
    expect(at.y - radius).toBeGreaterThan(4);
    expect(at.y).toBeLessThan(view.horizon);
    const half = (layout.picture.right - layout.picture.left) / 2;
    const away = Math.hypot(at.x - layout.picture.left - half, at.y - layout.picture.top - half);
    expect(away - radius).toBeGreaterThan(half * 1.21);
  });
});
