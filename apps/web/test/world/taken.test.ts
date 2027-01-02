import { DAY_FLOWERS } from "@yogananda/core";
import { Matrix4, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { Taken } from "../../src/world/taken.ts";

const FROM = { x: 0.3, y: -0.2, z: -0.07, wide: 0.2 };
const takes = (nth: number) => ({ x: -1 - nth * 0.01, y: -0.6, z: -4, turn: 0, tumbles: 0, size: 0.1 });
const at = (taken: Taken, nth: number): Vector3 => {
  const matrix = new Matrix4();
  taken.mesh!.getMatrixAt(nth, matrix);
  return new Vector3().setFromMatrixPosition(matrix);
};
const loosened = (many: number) => ({ name: "marigold" as const, many, light: 0, from: FROM });

describe("petals that a land takes", () => {
  it("are out there already for whoever comes late", () => {
    const taken = new Taken();
    taken.become("marigold");
    taken.step(loosened(3), takes, { time: 0, passed: 0.02 });
    expect(taken.mesh!.count).toBe(3);
    expect(at(taken, 2).z).toBeCloseTo(-4);
  });
  it("set out from the flower when somebody looks on", () => {
    const taken = new Taken();
    taken.become("marigold");
    taken.step(loosened(3), takes, { time: 0, passed: 0.02 });
    taken.step(loosened(4), takes, { time: 0.02, passed: 0.02 });
    expect(at(taken, 3).distanceTo(new Vector3(FROM.x, FROM.y, FROM.z))).toBeLessThan(0.02);
    for (let i = 0; i < 20; i += 1) taken.step(loosened(4), takes, { time: i, passed: 1 });
    expect(at(taken, 3).z).toBeCloseTo(-4);
  });
  it("don't set out all at once when somebody comes back later", () => {
    const taken = new Taken();
    taken.become("marigold");
    taken.step(loosened(3), takes, { time: 0, passed: 0.02 });
    taken.step(loosened(20), takes, { time: 9, passed: 0.02 });
    expect([at(taken, 3).z, at(taken, 19).z]).toEqual([-4, -4]);
  });
  it("are out there at once where nothing may move", () => {
    const taken = new Taken();
    taken.become("marigold");
    taken.step(loosened(3), takes, { time: 0, passed: 0 });
    taken.step(loosened(4), takes, { time: 60, passed: 0 });
    expect(at(taken, 3).z).toBeCloseTo(-4);
  });
  it("are enough to be seen, also from a flower that has only five", () => {
    for (const name of DAY_FLOWERS) {
      const taken = new Taken();
      taken.become(name);
      taken.step({ ...loosened(5), name }, takes, { time: 0, passed: 0.02 });
      expect(taken.mesh!.count, name).toBeGreaterThanOrEqual(5);
    }
  });
  it("are gone in the morning", () => {
    const taken = new Taken();
    taken.become("marigold");
    taken.step(loosened(9), takes, { time: 0, passed: 0.02 });
    taken.rest();
    expect(taken.mesh!.count).toBe(0);
  });
});
