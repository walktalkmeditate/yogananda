import { describe, expect, it } from "vitest";
import { seenAt, seenFrom, throughWindow } from "../../src/world/window-camera.ts";

const eye = { x: 0.2, y: -0.1, far: 1.5 };

/** Where a place lands in the window, by the frustum alone. */
const drawn = (place: { x: number; y: number; z: number }, wide: number) => {
  const { left, right, top, bottom } = throughWindow(eye, wide, 0.1);
  const depth = eye.far - place.z;
  const [x, y] = [((place.x - eye.x) * 0.1) / depth, ((place.y - eye.y) * 0.1) / depth];
  return { x: ((x - left) / (right - left) - 0.5) * wide, y: (y - bottom) / (top - bottom) - 0.5 };
};

describe("the window camera", () => {
  it("keeps what stands in the window itself in its place, wherever the eye is", () => {
    const at = drawn({ x: 0.7, y: 0.3, z: 0 }, 1.6);
    expect(at.x).toBeCloseTo(0.7);
    expect(at.y).toBeCloseTo(0.3);
  });

  it("finds the place behind the window that is seen at a point of it", () => {
    const behind = seenAt({ x: -0.4, y: 0.25 }, -30, eye);
    const at = drawn({ ...behind, z: -30 }, 1.6);
    expect(at.x).toBeCloseTo(-0.4);
    expect(at.y).toBeCloseTo(0.25);
  });

  it("says where in the window a place is seen", () => {
    const place = { x: 3, y: 0.4, z: -8 };
    const at = drawn(place, 1.6);
    expect(seenFrom(place, eye).x).toBeCloseTo(at.x);
    expect(seenFrom(place, eye).y).toBeCloseTo(at.y);
  });
});
