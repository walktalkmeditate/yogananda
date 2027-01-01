import { describe, expect, it } from "vitest";
import { Air, type Point } from "../src/air.ts";
import { Embers, Flakes, Flame, Hanging, Petals, Rope, Smoke } from "../src/in-the-air.ts";

const STEP = 1 / 60;
const wind = (x: number, y = 0) => ({ at: (): Point => [x, y] });
const run = (seconds: number, each: () => void) => {
  for (let i = 0; i < Math.round(seconds / STEP); i += 1) each();
};

describe("a flame", () => {
  it("leans with the air and swings past upright when it stops", () => {
    const flame = new Flame();
    run(0.8, () => flame.step([0.4, 0], STEP));
    expect(flame.lean).toBeGreaterThan(0.5);
    let least = 1;
    run(1, () => {
      flame.step([0, 0], STEP);
      least = Math.min(least, flame.lean);
    });
    expect(least).toBeLessThan(-0.05);
    run(3, () => flame.step([0, 0], STEP));
    expect(Math.abs(flame.lean)).toBeLessThan(0.01);
  });
  it("shrinks in a gust, never goes out, and grows back", () => {
    const flame = new Flame();
    let least = 1;
    run(1, () => {
      flame.step([3, 0], STEP);
      least = Math.min(least, flame.height);
    });
    expect(least).toBeLessThan(0.5);
    expect(least).toBeGreaterThan(0.15);
    run(3, () => flame.step([0, 0], STEP));
    expect(flame.height).toBeCloseTo(1, 1);
  });
  it("answers to the air where it stands, so two don't lean together", () => {
    const air = new Air(1.6, { breeze: 0 });
    const [near, far] = [new Flame(), new Flame()];
    let [most, least] = [0, 0];
    for (let i = 0; i < 30; i += 1) {
      if (i < 10) air.stir([0.3 + i * 0.02, 0.5], [0.32 + i * 0.02, 0.5], STEP);
      air.step(STEP);
      near.step(air.at(0.45, 0.5), STEP);
      far.step(air.at(1.4, 0.5), STEP);
      most = Math.max(most, Math.abs(near.lean));
      least = Math.max(least, Math.abs(far.lean));
    }
    expect(most).toBeGreaterThan(least * 5);
  });
});

describe("a flame that is offered", () => {
  it("leaps up, stays high a while, and settles", () => {
    const flame = new Flame();
    flame.flare();
    run(0.6, () => flame.step([0, 0], STEP));
    expect(flame.height).toBeGreaterThan(1.3);
    run(6, () => flame.step([0, 0], STEP));
    expect(flame.height).toBeCloseTo(1, 1);
  });
});

describe("a lamp hung on a chain", () => {
  it("swings back past the middle when the air lets it go, and comes to rest", () => {
    const lamp = new Hanging();
    run(1, () => lamp.step(0.6, STEP));
    expect(lamp.swing).toBeGreaterThan(0.01);
    let least = 1;
    run(3, () => {
      lamp.step(0, STEP);
      least = Math.min(least, lamp.swing);
    });
    expect(least).toBeLessThan(-0.01);
    run(40, () => lamp.step(0, STEP));
    expect(Math.abs(lamp.swing)).toBeLessThan(0.002);
  });
  it("never swings wildly, however hard it is blown", () => {
    const lamp = new Hanging();
    let most = 0;
    run(10, () => {
      lamp.step(9, STEP);
      most = Math.max(most, Math.abs(lamp.swing));
    });
    expect(most).toBeLessThan(0.2);
  });
});

describe("a thread of smoke", () => {
  it("ends with the stick, and what is in the air goes on rising until it is gone", () => {
    const smoke = new Smoke();
    run(2, () => smoke.step(wind(0), [0.5, 0.8], STEP));
    const highest = smoke.points[0]!.y;
    run(1, () => smoke.step(wind(0), undefined, STEP));
    expect(smoke.points[0]!.y).toBeLessThan(highest);
    expect(Math.min(...smoke.points.map(({ age }) => age))).toBeGreaterThan(0.9);
    run(6, () => smoke.step(wind(0), undefined, STEP));
    expect(smoke.points).toHaveLength(0);
  });
  const risen = (air: { at(x: number, y: number): Point }, seconds = 3) => {
    const smoke = new Smoke();
    run(seconds, () => smoke.step(air, [0.5, 0.8], STEP));
    return smoke;
  };
  it("rises from the tip", () => {
    const { points } = risen(wind(0));
    expect(points.at(-1)!.y).toBeCloseTo(0.8, 1);
    expect(points[0]!.y).toBeLessThan(0.6);
  });
  it("bends downwind", () => {
    expect(risen(wind(0.2)).points[0]!.x).toBeGreaterThan(0.7);
  });
  it("thins where it is stretched", () => {
    const smoke = risen(wind(0));
    const before = Math.max(...smoke.points.slice(20, 60).map((_, i) => smoke.thickness(i + 20)));
    const gust = { at: (_: number, y: number): Point => [y < 0.68 ? 1.6 : 0, 0] };
    run(0.35, () => smoke.step(gust, [0.5, 0.8], STEP));
    const thinnest = Math.min(...smoke.points.slice(1, -1).map((_, i) => smoke.thickness(i + 1)));
    expect(thinnest).toBeLessThan(before * 0.4);
  });
  it("doesn't pile up", () => {
    expect(risen(wind(0), 30).points.length).toBeLessThan(260);
  });
});

describe("snow", () => {
  it("answers a gust sooner the lighter it is", () => {
    const flakes = new Flakes(200, 1.6, 7);
    const before = flakes.all.map((flake) => flake.vx);
    run(0.12, () => flakes.step(wind(0.6), STEP));
    const gained = (heavy: boolean) => {
      const some = flakes.all.map((flake, i) => ({ flake, gain: flake.vx - before[i]! })).filter(({ flake }) => (heavy ? flake.near > 0.75 : flake.near < 0.25));
      return some.reduce((sum, { gain }) => sum + gain, 0) / some.length;
    };
    expect(gained(false)).toBeGreaterThan(gained(true) * 1.6);
  });
  it("falls, and always stays in the view", () => {
    const flakes = new Flakes(60, 1.6, 7);
    const y = flakes.all[0]!.y;
    flakes.step(wind(0), STEP);
    expect(flakes.all[0]!.y).toBeGreaterThan(y);
    run(30, () => flakes.step(wind(0.3), STEP));
    for (const flake of flakes.all) {
      expect(flake.x).toBeGreaterThan(-0.1);
      expect(flake.x).toBeLessThan(1.7);
      expect(flake.y).toBeLessThan(1.1);
    }
  });
});

describe("embers", () => {
  it("burn out once their fire is gone", () => {
    const embers = new Embers(3);
    run(3, () => embers.step(wind(0), [0.5, 0.8], STEP));
    expect(embers.all.length).toBeGreaterThan(0);
    run(4, () => embers.step(wind(0), undefined, STEP));
    expect(embers.all).toEqual([]);
  });
  it("rise from the fire, cool and go out", () => {
    const embers = new Embers(3);
    run(6, () => embers.step(wind(0), [0.5, 0.6], STEP));
    expect(embers.all.length).toBeGreaterThan(2);
    expect(embers.all.length).toBeLessThan(40);
    expect(Math.min(...embers.all.map(({ y }) => y))).toBeLessThan(0.55);
  });
});

describe("a garland", () => {
  const line: Point[] = Array.from({ length: 21 }, (_, i) => [0.4 + i * 0.01, 0.5]);
  const brushed = () => {
    const rope = new Rope(line, [0, 20]);
    const hand = { at: (x: number): Point => [0, x < 0.46 ? 0.9 : 0] };
    run(0.05, () => rope.step(hand, STEP));
    return rope;
  };
  it("is held at its ends", () => {
    const rope = brushed();
    expect(rope.at(0)).toEqual(line[0]);
    expect(rope.at(20)).toEqual(line[20]);
  });
  it("carries a push along itself, a little later", () => {
    const rope = brushed();
    const far = () => Math.abs(rope.at(14)[1] - 0.5);
    const atOnce = far();
    let most = 0;
    run(0.5, () => {
      rope.step(wind(0), STEP);
      most = Math.max(most, far());
    });
    expect(most).toBeGreaterThan(atOnce * 2);
  });
  it("comes to rest where it was hung", () => {
    const rope = brushed();
    expect(Math.abs(rope.at(3)[1] - 0.5)).toBeGreaterThan(0.001);
    run(8, () => rope.step(wind(0), STEP));
    line.forEach(([x, y], i) => {
      expect(rope.at(i)[0]).toBeCloseTo(x, 3);
      expect(rope.at(i)[1]).toBeCloseTo(y, 3);
    });
  });
});

describe("a fallen petal", () => {
  it("drifts down, comes to rest on the ledge, and is gone in time", () => {
    const petals = new Petals();
    petals.shed([0.5, 0.4], [0.1, 0]);
    run(6, () => petals.step(wind(0), 0.8, STEP));
    expect(petals.all[0]!.y).toBeCloseTo(0.8, 1);
    run(60, () => petals.step(wind(0), 0.8, STEP));
    expect(petals.all.length).toBe(0);
  });
});
