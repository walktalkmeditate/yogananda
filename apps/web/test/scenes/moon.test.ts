import { describe, expect, it } from "vitest";
import { SCENES } from "../../src/scenes/index";
import { MOON_SIZE, moonIn } from "../../src/scenes/standing";
import { viewOf } from "../../src/scenes/view";
import { WINDOWS } from "./windows";

const UNDER_THE_SKY = ["altar", "jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];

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
