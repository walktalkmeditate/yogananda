import { type Afloat, ONE_ALTAR } from "@yogananda/core";
import { parse } from "yaml";
import { type BufferGeometry, type Mesh, type ShaderMaterial, Vector3 } from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import written from "../../../../content/stories.yaml?raw";
import { makeBenares } from "../../src/world/land/benares.ts";
import { makeEncinitas } from "../../src/world/land/encinitas.ts";
import { makeGalilee } from "../../src/world/land/galilee.ts";
import { makeHimalaya } from "../../src/world/land/himalaya.ts";
import { makeHooghly } from "../../src/world/land/hooghly.ts";
import type { Land, Now } from "../../src/world/land/land.ts";
import { seenFrom, towardMoon } from "../../src/world/window-camera.ts";

const LANDS: Record<string, () => Promise<Land>> = { jesus: makeGalilee, babaji: makeHimalaya, "lahiri-mahasaya": makeBenares, "sri-yukteswar": makeHooghly, yogananda: makeEncinitas };
const [DESK, PHONE] = [1.6, 0.46];

beforeAll(() => {
  vi.stubGlobal("fetch", async () => new Response(""));
  vi.stubGlobal("createImageBitmap", async () => ({ width: 1, height: 1 }));
});

/** A land as it stands in a window of this shape, on an evening. */
async function seen(master: string, wide: number): Promise<{ land: Land; now: Now }> {
  const land = await LANDS[master]!();
  const far = wide < 0.8 ? 1.15 : 1.5;
  const eye = { x: 0, y: land.fit(wide, far), far };
  const now: Now = { time: 60, passed: 0.03, day: 0.1, stars: 0.9, lamps: 1, month: 6, still: 0, feast: false, wide, eye };
  land.step?.(now);
  land.group.updateMatrixWorld();
  return { land, now };
}

describe("the stories in a land", () => {
  const stories = (parse(written) as { master: string; at: string }[]).filter(({ master, at }) => ONE_ALTAR.includes(master) && at !== "picture" && at !== "lamp");
  it.each(stories)("$master has a place for $at", async ({ master, at }) => {
    const { land, now } = await seen(master, DESK);
    expect(Object.keys(land.spots!(now))).toContain(at);
  });
});

describe("a lamp set in a land", () => {
  const shapes = ONE_ALTAR.flatMap((master) => [DESK, PHONE].map((wide) => ({ master, wide })));
  it.each(shapes)("is in view for $master, in a window $wide as wide as it is high", async ({ master, wide }) => {
    const { land, now } = await seen(master, wide);
    const offered: Afloat[] = [{ slot: 0, age: 60 }];
    land.burning!(now, offered);
    const { x, y } = seenFrom(land.lampStands!(now, offered)!, now.eye);
    expect(Math.abs(x)).toBeLessThan(wide / 2);
    expect(Math.abs(y)).toBeLessThan(0.5);
  });
});

describe("the stories told in a land", () => {
  const told = (parse(written) as { master: string; at: string }[]).filter(({ master, at }) => ONE_ALTAR.includes(master) && at !== "picture" && at !== "lamp");
  it.each(told)("$master's at $at can be touched", async ({ master, at }) => {
    const { land, now } = await seen(master, DESK);
    const { x, y } = seenFrom(land.spots!(now)[at]!, now.eye);
    expect(Math.abs(x)).toBeLessThan(DESK / 2 - 0.03);
    expect(y).toBeGreaterThan(-0.26);
    expect(y).toBeLessThan(0.48);
  });
});

describe("the moon", () => {
  /** As far from its middle to its edge, in window heights, seen from the farthest eye. */
  const RADIUS = 0.034;
  const shapes = ONE_ALTAR.flatMap((master) => [DESK, 1.76, 2.17, PHONE, 0.56].map((wide) => ({ master, wide })));
  it.each(shapes)("is whole in the window for $master, $wide as wide as it is high", async ({ master, wide }) => {
    const { land, now } = await seen(master, wide);
    const [x, y, z] = towardMoon(land.moon!, wide, now.eye);
    const at = { x: now.eye.x - (x / z) * now.eye.far, y: now.eye.y - (y / z) * now.eye.far };
    expect(z).toBeLessThan(0);
    expect(Math.abs(at.x)).toBeLessThan(wide / 2 - RADIUS);
    expect(at.y).toBeLessThan(0.5 - RADIUS);
  });
});

describe("the cobra in the sand", () => {
  it("comes up beside his picture on a phone, and not behind it", async () => {
    const { land, now } = await seen("sri-yukteswar", PHONE);
    const { x } = seenFrom(land.spots!(now)["sand"]!, now.eye);
    expect(x).toBeGreaterThan(0.13);
    expect(x).toBeLessThan(PHONE / 2 - 0.03);
  });
  const SAND_AND_WATER = [
    { wide: DESK, place: "the sand far from it", x: -0.1, y: -0.22, comes: true },
    { wide: PHONE, place: "the sand under his lamp", x: 0.13, y: -0.2, comes: true },
    { wide: DESK, place: "the river", x: 0.3, y: 0.05, comes: false },
  ];
  it.each(SAND_AND_WATER)("comes ($comes) for a tap on $place, in a window $wide as wide as it is high", async ({ wide, x, y, comes }) => {
    const { land, now } = await seen("sri-yukteswar", wide);
    land.touch!({ eye: now.eye, x, y, kind: "tap" });
    land.step!(now);
    expect(/cobra/.test(land.says!() ?? "")).toBe(comes);
  });
});

describe("a lamp let go in Babaji's mountains", () => {
  const leaning = async (x: number, y: number) => {
    const { land, now } = await seen("babaji", DESK);
    const eye = { ...now.eye, x: 0.07, y: now.eye.y + 0.03 };
    const where = land.landing!({ eye, x, y, kind: "up" })!;
    return seenFrom(land.lampStands!(now, [{ slot: 0, age: 60, where }])!, eye);
  };
  it.each([["a far ridge", 0.55, 0.05], ["the hill in front", 0.6, -0.12]])("stands where it was let go on %s, wherever the eye is", async (_, x, y) => {
    const stands = await leaning(x, y);
    expect(stands.x).toBeCloseTo(x, 1.7);
    expect(stands.y).toBeCloseTo(y, 1.7);
  });
  it("is never behind the ledge", async () => {
    expect((await leaning(0.5, -0.45)).y).toBeGreaterThan(-0.26);
  });
});

describe("the photographs in a land", () => {
  /** How far the eye goes to a side and up, as a hand moves or a phone is tilted. What is far goes along with it. */
  const LEANS = { x: 0.082, y: 0.04 };
  /** The first point over the ledge, as the pages lay it out. */
  const LEDGE = { [DESK]: -0.25, [PHONE]: -0.23 };
  const covers = async (master: string, wide: number, side: number, up: number) => {
    const { land, now } = await seen(master, wide);
    const eye = { ...now.eye, x: side * LEANS.x, y: now.eye.y + up * LEANS.y };
    const points: { x: number; y: number }[] = [];
    land.group.traverse((one) => {
      const { material, geometry } = one as Mesh<BufferGeometry, ShaderMaterial>;
      if (!material?.uniforms?.["uSheet"]) return;
      const at = geometry.getAttribute("position");
      for (let i = 0; i < at.count; i += 1) points.push(seenFrom(one.localToWorld(new Vector3().fromBufferAttribute(at, i)), eye));
    });
    return { left: Math.min(...points.map(({ x }) => x)), right: Math.max(...points.map(({ x }) => x)), low: Math.min(...points.map(({ y }) => y)) };
  };
  const shapes = ONE_ALTAR.flatMap((master) => [DESK, PHONE].map((wide) => ({ master, wide })));
  it.each(shapes)("reach the right edge for $master, in a window $wide as wide as it is high", async ({ master, wide }) => {
    expect((await covers(master, wide, -1, 0)).right).toBeGreaterThan(wide / 2);
  });
  it.each(ONE_ALTAR)("reach the left edge of a phone for %s", async (master) => {
    expect((await covers(master, PHONE, 1, 0)).left).toBeLessThan(-PHONE / 2);
  });
  /** On a wide window a photograph that ends begins again, mirrored, and his picture's frame hides where. */
  const frameEnds = (wide: number) => -wide / 2 + 0.58;
  const wides = ONE_ALTAR.flatMap((master) => [DESK, 1.76, 2.17].map((wide) => ({ master, wide })));
  it.each(wides)("don't show where they are mirrored for $master, in a window $wide as wide as it is high", async ({ master, wide }) => {
    const { land, now } = await seen(master, wide);
    const seams: number[] = [];
    land.group.traverse((one) => {
      const { material, geometry } = one as Mesh<BufferGeometry, ShaderMaterial>;
      if (!material?.uniforms?.["uSheet"]) return;
      const [at, uv] = [geometry.getAttribute("position"), geometry.getAttribute("uv")];
      const points = Array.from({ length: at.count }, (_, i) => ({ x: seenFrom(one.localToWorld(new Vector3().fromBufferAttribute(at, i)), now.eye).x, along: uv.getX(i) }));
      const [begins, ends] = [points.reduce((a, b) => (b.along < a.along ? b : a)), points.reduce((a, b) => (b.along > a.along ? b : a))];
      if (begins.x > ends.x && begins.x < wide / 4) seams.push(begins.x);
    });
    expect(Math.max(-Infinity, ...seams)).toBeLessThan(frameEnds(wide));
  });
  it.each([DESK, PHONE])("go down behind Babaji's ledge, in a window %d as wide as it is high", async (wide) => {
    expect((await covers("babaji", wide, 0, 1)).low).toBeLessThan(LEDGE[wide]!);
  });
});
