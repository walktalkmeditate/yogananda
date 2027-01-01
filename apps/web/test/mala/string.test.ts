import { describe, expect, it } from "vitest";
import { hang, SEEN } from "../../src/mala/string.ts";

const WINDOWS: [string, number, number][] = [["a small phone", 320, 568], ["a phone", 393, 852], ["a phone on its side", 852, 393], ["a tablet", 820, 1180], ["a desk", 1440, 900], ["a tall screen", 1440, 2560], ["a narrow half of one", 320, 1366]];

describe.each(WINDOWS)("the string in %s", (_, wide, high) => {
  const { beads, thumb, lamp, radius } = hang(7, wide, high);
  it("has the bead that is being told under the thumb", () => {
    const told = beads.find(({ pull }) => pull === 7)!;
    expect(Math.hypot(told.x - thumb.x, told.y - thumb.y)).toBeLessThan(0.01);
  });
  it("brings the next bead from above, and the last goes on down to the lamp", () => {
    const [last, next] = [6, 8].map((n) => beads.find(({ pull }) => pull === n)!);
    expect(next!.y).toBeLessThan(thumb.y);
    expect(last!.y).toBeGreaterThan(thumb.y);
    expect(lamp.y).toBeGreaterThan(thumb.y + radius);
  });
  it("keeps the beads side by side", () => {
    const along = [...beads].sort((a, b) => a.pull - b.pull);
    for (let i = 1; i < along.length; i += 1) {
      const apart = Math.hypot(along[i]!.x - along[i - 1]!.x, along[i]!.y - along[i - 1]!.y);
      expect(apart).toBeGreaterThan(along[i]!.radius + along[i - 1]!.radius - 0.5);
    }
  });
  it("reaches past the top of the window", () => {
    expect(Math.min(...beads.map(({ y, radius }) => y + radius))).toBeLessThan(0);
  });
  it("never has more beads than the shader draws", () => {
    for (let at = 100; at < 120; at += 0.25) expect(hang(at, wide, high).beads.length).toBeLessThanOrEqual(SEEN);
  });
});

it("makes room for the guru bead, which is larger", () => {
  const { beads } = hang(109, 393, 852);
  const [guru, next] = [109, 110].map((n) => beads.find(({ pull }) => pull === n)!);
  expect(guru!.radius).toBeGreaterThan(next!.radius);
  expect(guru!.y - next!.y).toBeGreaterThan(guru!.radius);
});
