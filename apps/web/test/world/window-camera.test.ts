import { describe, expect, it } from "vitest";
import { AT_REST, between, type Drift, drifted, type Eye, type Frame, nearTo, partWay, seenAt, seenAtRest, seenFrom, seenWhile, throughWindow, wholeWindow, withinSheets } from "../../src/world/window-camera.ts";

const eye = { x: 0.2, y: -0.1, far: 1.5 };
const WIDE = 1.6;

/** Where a place lands in the window, by the frustum alone. */
const drawn = (place: { x: number; y: number; z: number }, from: Eye = eye, frame: Frame = wholeWindow(WIDE)) => {
  const { left, right, top, bottom } = throughWindow(from, frame, 0.1);
  const depth = from.far - place.z;
  const [x, y] = [((place.x - from.x) * 0.1) / depth, ((place.y - from.y) * 0.1) / depth];
  return { x: ((x - left) / (right - left) - 0.5) * WIDE, y: (y - bottom) / (top - bottom) - 0.5 };
};

describe("the window camera", () => {
  it("keeps what stands in the window itself in its place, wherever the eye is", () => {
    const at = drawn({ x: 0.7, y: 0.3, z: 0 });
    expect(at.x).toBeCloseTo(0.7);
    expect(at.y).toBeCloseTo(0.3);
  });

  it("finds the place behind the window that is seen at a point of it", () => {
    const behind = seenAt({ x: -0.4, y: 0.25 }, -30, eye);
    const at = drawn({ ...behind, z: -30 });
    expect(at.x).toBeCloseTo(-0.4);
    expect(at.y).toBeCloseTo(0.25);
  });

  it("says where in the window a place is seen", () => {
    const place = { x: 3, y: 0.4, z: -8 };
    const at = drawn(place);
    expect(seenFrom(place, eye).x).toBeCloseTo(at.x);
    expect(seenFrom(place, eye).y).toBeCloseTo(at.y);
  });

  it("draws the window's own plane where a drift says while the view moves", () => {
    const drift: Drift = { scale: 1.7, x: 0.3, y: -0.2 };
    const moved = drifted(eye, WIDE, drift);
    const at = drawn({ x: 0.1, y: 0.2, z: 0 }, moved.eye, moved.frame);
    expect(at.x).toBeCloseTo(0.1 * 1.7 + 0.3);
    expect(at.y).toBeCloseTo(0.2 * 1.7 - 0.2);
  });
});

describe("the way from one altar into another", () => {
  const small = { x: -0.4, y: 0.1, wide: 0.2 };
  const large = { x: -0.45, y: 0.05, wide: 0.42 };
  const middleOf = ({ x, y, wide }: typeof small, drift: Drift) => ({ x: x * drift.scale + drift.x, y: y * drift.scale + drift.y, wide: wide * drift.scale });

  it("begins at the first and ends at the second", () => {
    expect(between(small, large, 0).first).toEqual({ scale: 1, x: 0, y: 0 });
    const { second } = between(small, large, 1);
    expect(second.scale).toBeCloseTo(1);
    expect(second.x).toBeCloseTo(0);
    expect(second.y).toBeCloseTo(0);
  });

  it("keeps the picture of one over the picture of the other all the way", () => {
    for (const along of [0.2, 0.5, 0.9]) {
      const { first, second } = between(small, large, along);
      const [a, b] = [middleOf(small, first), middleOf(large, second)];
      expect(a.x).toBeCloseTo(b.x);
      expect(a.y).toBeCloseTo(b.y);
      expect(a.wide).toBeCloseTo(b.wide);
    }
  });
});

describe("coming near", () => {
  const eye = { x: 0, y: 0.13, far: 1.5 };
  const stick = { x: -0.61, y: -0.2, z: 0.21 };

  it("brings a thing that stands before the window to its middle", () => {
    const { x, y } = seenWhile(stick, eye, 1.6, nearTo(stick, 0.2, eye));
    expect([x, y].map((one) => Math.abs(one) < 1e-9)).toEqual([true, true]);
  });
  it("shows as much around it as was asked for", () => {
    const drift = nearTo(stick, 0.2, eye);
    const [top, bottom] = [0.1, -0.1].map((by) => seenWhile({ ...stick, y: stick.y + by }, eye, 1.6, drift).y);
    expect(top! - bottom!).toBeCloseTo(1, 9);
  });
  it("sets out from the whole view, and ends near", () => {
    const drift = nearTo(stick, 0.2, eye);
    expect([partWay(drift, 0), partWay(drift, 1)]).toEqual([AT_REST, drift]);
  });
  it("goes straight there, without swinging past it", () => {
    const drift = nearTo(stick, 0.2, eye);
    const across = [0, 0.25, 0.5, 0.75, 1].map((along) => Math.abs(seenWhile(stick, eye, 1.6, partWay(drift, along)).x));
    expect([...across].sort((a, b) => b - a)).toEqual(across);
  });
  it("knows what a hand is over, as if the view were at rest", () => {
    const drift = nearTo(stick, 0.2, eye);
    const under = seenAtRest(seenWhile(stick, eye, 1.6, drift), stick.z, eye, 1.6, drift);
    const there = seenFrom(stick, eye);
    expect([under.x, under.y]).toEqual([expect.closeTo(there.x, 9), expect.closeTo(there.y, 9)]);
  });
});

describe("how far the eye can go to each side, until a photograph behind the window ends", () => {
  const far = 1.5;
  const cut = (x: number, z: number) => ({ x, z, isCut: true });
  const sheet = (left: number, right: number, z: number, bent = z) => ({ left: cut(left, z), right: cut(right, bent) });
  it("is where its edge comes to the edge of the window", () => {
    const [left, right] = withinSheets([sheet(-4, 3.6, -3)], 2, far);
    expect(seenAt({ x: -1, y: 0 }, -3, { x: right, y: 0, far }).x).toBeCloseTo(-4);
    expect(seenAt({ x: 1, y: 0 }, -3, { x: left, y: 0, far }).x).toBeCloseTo(3.6);
  });
  it("is set by whichever layer ends first", () => {
    expect(withinSheets([sheet(-4, 4, -3), sheet(-9, 9, -5)], 2, far)).toEqual(withinSheets([sheet(-4, 4, -3)], 2, far));
  });
  it("goes on over its neighbors, which may bend toward the eye", () => {
    const [left, right] = withinSheets([sheet(-4, 4, -3), sheet(-12, -4, -3), sheet(4, 5, -3, -1)], 2, far);
    expect(right).toBeCloseTo(withinSheets([sheet(-12, 12, -3)], 2, far)[1]);
    expect(left).toBeCloseTo(withinSheets([sheet(-5, 5, -1)], 2, far)[0]);
  });
  it("has nothing to do with a boat, which ends by itself, or with an end that is never seen", () => {
    const boat = { left: { x: -5, z: -3, isCut: false }, right: { x: 5, z: -3, isCut: false } };
    expect(withinSheets([boat, sheet(-0.6, 0.5, -1.5)], 2, far)).toEqual([-Infinity, Infinity]);
  });
});
