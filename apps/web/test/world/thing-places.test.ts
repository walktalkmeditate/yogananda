import { describe, expect, it } from "vitest";
import { Group, Vector3 } from "three";
import { onTop, put } from "../../src/world/thing-places.ts";
import { seenFrom } from "../../src/world/window-camera.ts";

const eye = { x: 0.1, y: 0.05, far: 1.5 };
const pane = { left: 0.3, right: 0.42, top: -0.2, bottom: -0.33 };

describe("a thing on the ledge", () => {
  it("stands on the ledge, with its foot seen where the page says", () => {
    const at = onTop(pane, -0.3, eye);
    expect(at.y).toBe(-0.3);
    expect(seenFrom(at, eye).x).toBeCloseTo(0.36);
    expect(seenFrom(at, eye).y).toBeCloseTo(-0.33);
  });

  it("is seen as wide as the page says", () => {
    const at = onTop(pane, -0.3, eye);
    expect(seenFrom({ ...at, x: at.x + at.scale / 2 }, eye).x).toBeCloseTo(pane.right);
  });
});

describe("a thing that stands far to one side", () => {
  it("doesn't slant away from whoever stands before the middle", () => {
    const group = new Group();
    const at = { x: 0.7, y: -0.3, z: 0.1, scale: 0.2 };
    put({ group, be: () => {} }, at, eye);
    group.updateMatrixWorld();
    const [front, back] = [0.5, -0.5].map((z) => seenFrom(group.localToWorld(new Vector3(0, 0, z)), eye).x) as [number, number];
    expect(Math.abs(front - back)).toBeLessThan(0.03);
  });
});
