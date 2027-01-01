import { describe, expect, it } from "vitest";
import { HEART_TO_STAR, PERSON, ROUND, toward, wrap, YEAR } from "../../src/sky/worlds.ts";
import { Way } from "../../src/sky/way.ts";

const run = (way: Way, seconds: number): void => {
  for (let t = 0; t < seconds; t += 1 / 60) way.step(1 / 60);
};

describe("the worlds, each in the middle of the next", () => {
  it("come back to the first one: whoever holds the galaxies is the star in the middle of a year", () => {
    const [outer, inner] = [1, Math.exp(-ROUND)];
    expect(outer * PERSON * YEAR).toBeCloseTo(inner, 12);
    expect(HEART_TO_STAR).toBeGreaterThan(0);
  });
  it("are the same again after one round", () => {
    expect(wrap(3 + ROUND)).toBeCloseTo(3);
    expect(wrap(3 - 2 * ROUND)).toBeCloseTo(3);
  });
});

describe("the way to somewhere", () => {
  it("goes out to where it is next, and in to where it was last", () => {
    expect(toward(2, 5, 1)).toBe(5);
    expect(toward(2, 5, -1)).toBeCloseTo(5 - ROUND);
    expect(toward(5, 2, 1)).toBeCloseTo(2 + ROUND);
  });
  it("goes all the way round to where somebody is already", () => {
    expect(toward(2, 2, 1)).toBeCloseTo(2 + ROUND);
    expect(toward(2, 2 + 1e-4, -1)).toBeCloseTo(2 - ROUND, 2);
  });
});

describe("going there", () => {
  it("arrives when it said it would, and rests", () => {
    const way = new Way(1);
    way.travelTo(5, 4);
    expect(way.isTravelling).toBe(true);
    run(way, 4.1);
    expect(way.far).toBe(5);
    expect(way.isTravelling).toBe(false);
  });
  it("is stopped by a hand, where it is", () => {
    const way = new Way(1);
    way.travelTo(5, 4);
    run(way, 2);
    way.stop();
    const { far } = way;
    run(way, 2);
    expect(way.far).toBe(far);
    expect(far).toBeGreaterThan(2);
  });
  it("goes on for a little after a push, and comes to rest", () => {
    const way = new Way(1);
    way.push(3);
    run(way, 1);
    const soon = way.far;
    run(way, 6);
    const later = way.far;
    run(way, 6);
    expect(soon).toBeGreaterThan(1.5);
    expect(way.far - later).toBeLessThan(0.001);
  });
  it("isn't pushed faster than one can see", () => {
    const way = new Way(1);
    for (let i = 0; i < 50; i += 1) way.push(4);
    run(way, 0.5);
    expect(way.far).toBeLessThan(1 + 7 * 0.5);
  });
  it("follows two fingers: closer together is further out", () => {
    const way = new Way(1);
    way.pinch(200, 100);
    expect(way.far).toBeGreaterThan(1.5);
    way.pinch(100, 200);
    expect(way.far).toBeCloseTo(1);
  });
  it("can be led to another place on the way there", () => {
    const way = new Way(1);
    way.travelTo(5, 4);
    run(way, 2);
    expect(way.goal).toBe(5);
    way.aim(5.3);
    run(way, 2.1);
    expect(way.far).toBe(5.3);
    expect(way.goal).toBeUndefined();
  });
});
