import { describe, expect, it } from "vitest";
import { pointsIn, Swarm } from "../../src/pillar/swarm.ts";

const MANY = 300;
const LAMP = { x: -1.4, y: 0.2 };
const isInTheMiddle = (x: number, y: number): boolean => Math.hypot(x - 0.5, y - 0.25) < 0.2;
const run = (swarm: Swarm, seconds: number): void => {
  for (let t = 0; t < seconds; t += 1 / 60) swarm.step(1 / 60, t, LAMP);
};
const furthest = (at: Float32Array, from: (i: number) => [number, number]): number =>
  Math.max(...Array.from({ length: at.length / 2 }, (_, i) => Math.hypot(at[i * 2]! - from(i)[0], at[i * 2 + 1]! - from(i)[1])));

describe("points in a drawing", () => {
  it("all lie on its ink, with up being up", () => {
    const { points } = pointsIn(isInTheMiddle, MANY);
    expect(points).toHaveLength(MANY * 2);
    expect(furthest(points, () => [0, 0.5])).toBeLessThan(0.4);
  });
  it("say how much of the drawing is ink", () => {
    expect(pointsIn(isInTheMiddle, MANY).share).toBeCloseTo(Math.PI * 0.04, 1);
  });
  it("are none where there is no ink", () => {
    expect(pointsIn(() => false, MANY)).toEqual({ points: new Float32Array(MANY * 2), share: 0 });
  });
});

describe("a swarm of sparks", () => {
  const { points } = pointsIn(isInTheMiddle, MANY);
  const ofPoint = (i: number): [number, number] => [points[i * 2]!, points[i * 2 + 1]!];

  it("waits around its lamp", () => {
    const swarm = new Swarm(MANY);
    run(swarm, 3);
    expect(furthest(swarm.at, () => [LAMP.x, LAMP.y])).toBeLessThan(0.5);
  });
  it("gathers into a shape", () => {
    const swarm = new Swarm(MANY);
    swarm.gather(points);
    run(swarm, 3);
    expect(furthest(swarm.at, ofPoint)).toBeLessThan(0.02);
  });
  it("doesn't jump when it is called to a new shape on the way", () => {
    const swarm = new Swarm(MANY);
    swarm.gather(points);
    run(swarm, 0.3);
    const before = swarm.at.slice();
    swarm.gather(points.map((one) => -one));
    swarm.step(1 / 60, 0.3, LAMP);
    expect(furthest(swarm.at, (i) => [before[i * 2]!, before[i * 2 + 1]!])).toBeLessThan(0.3);
  });
  it("is at rest once it has gathered, until it is let go", () => {
    const swarm = new Swarm(MANY);
    swarm.gather(points);
    run(swarm, 1);
    expect(swarm.isAtRest).toBe(false);
    run(swarm, 4);
    expect(swarm.isAtRest).toBe(true);
    swarm.loosen();
    expect(swarm.isAtRest).toBe(false);
  });
  it("goes back to its lamp when it is let go", () => {
    const swarm = new Swarm(MANY);
    swarm.gather(points);
    run(swarm, 2);
    swarm.loosen();
    run(swarm, 3);
    expect(furthest(swarm.at, () => [LAMP.x, LAMP.y])).toBeLessThan(0.5);
  });
  it("is there at once for someone who asked for less motion", () => {
    const swarm = new Swarm(MANY);
    swarm.gather(points);
    swarm.settle();
    expect(furthest(swarm.at, ofPoint)).toBe(0);
  });
});
