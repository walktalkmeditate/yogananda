import { expect, test } from "vitest";
import { Beholder, findRing, RING, type Seen, ringTurnedAt } from "../src/passing.ts";

/** The same every time, and like the noise of a camera in the dark. */
const noise = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 2;

interface View {
  turned: number;
  x?: number;
  y?: number;
  r?: number;
  /** How much narrower it looks from the side. */
  tilt?: number;
  /** In shades. */
  noise?: number;
  /** A window, a lamp, or whatever else is bright behind it. */
  behind?: number;
  lit?: boolean[];
  seed?: number;
}
const SIZE = 120;
/** What a camera sees of a phone that shows its flame. Each lamp shines a little over its neighbors. */
function view({ turned, x = 60, y = 60, r = 38, tilt = 1, noise: much = 6, behind = 0, lit = RING, seed = 7 }: View): Seen {
  const rough = noise(seed);
  const shades = new Uint8ClampedArray(SIZE * SIZE);
  for (let py = 0; py < SIZE; py += 1)
    for (let px = 0; px < SIZE; px += 1) {
      const [across, down] = [(px - x) / tilt, py - y];
      const far = Math.hypot(across, down);
      let shade = 12 + 210 * Math.exp(-((far / (r * 0.3)) ** 2)) + behind * (px / SIZE);
      for (const [i, one] of lit.entries()) {
        if (!one) continue;
        const angle = ((i + 0.5) / lit.length + turned) * 2 * Math.PI - Math.PI / 2;
        shade += 190 * Math.exp(-(((across - Math.cos(angle) * r) ** 2 + (down - Math.sin(angle) * r) ** 2) / (r * 0.095) ** 2));
      }
      shades[py * SIZE + px] = shade + rough() * much;
    }
  return { shades, wide: SIZE, high: SIZE };
}
/** Looks at it as often as a phone can, for so many seconds, and says how sure it is at the end. */
function look(seconds: number, each: (at: number, i: number) => View): number {
  const beholder = new Beholder();
  let sure = 0;
  for (let i = 0; i < seconds * 10; i += 1) sure = Math.max(sure, beholder.see(view({ seed: i + 1, ...each(i / 10, i) }), i / 10));
  return sure;
}

test("the order of the lamps is like itself only when it is laid on itself", () => {
  const same = (by: number) => RING.filter((one, i) => one === RING[(i + by) % RING.length]).length;
  expect(RING.map((_, by) => same(by))).toEqual([31, ...Array<number>(30).fill(15)]);
});
test("the ring is found where it is, and how far it has turned", () => {
  const found = findRing(view({ turned: 0.3, x: 66, y: 54, r: 34 }));
  expect([found.like > 0.8, Math.abs(found.x - 66) < 3, Math.abs(found.y - 54) < 3, Math.abs(found.r - 34) < 3, Math.abs(found.turned - 0.3) < 0.03]).toEqual([true, true, true, true, true]);
});
test("a flame that a friend shows is known within two seconds", () => {
  expect(look(2, (at) => ({ turned: ringTurnedAt(at + 4) }))).toBe(1);
});
test("it is known in hands that shake, from the side, with a window behind it", () => {
  expect(look(3, (at, i) => ({ turned: ringTurnedAt(at + 11) + 0.01 * Math.sin(at * 5), x: 60 + 5 * Math.sin(i), y: 62 + 4 * Math.cos(i * 1.3), r: 34 + Math.sin(i / 3), tilt: 0.88, noise: 22, behind: 70 }))).toBe(1);
});
test("it is known from a little further away", () => {
  expect(look(3, (at) => ({ turned: ringTurnedAt(at), r: 24, noise: 10 }))).toBe(1);
});
test("a picture of it lights nothing, because nothing in it turns", () => {
  expect(look(4, () => ({ turned: 0.4 }))).toBeLessThan(0.5);
});
test("a ring of lamps in another order lights nothing", () => {
  expect(look(3, (at) => ({ turned: ringTurnedAt(at), lit: RING.map((_, i) => i % 2 === 0) }))).toBeLessThan(0.5);
});
test("a mirror lights nothing", () => {
  expect(look(3, (at) => ({ turned: -ringTurnedAt(at), lit: [...RING].reverse() }))).toBeLessThan(0.5);
});
test("a dark room lights nothing", () => {
  expect(look(3, () => ({ turned: 0, lit: [], noise: 40 }))).toBeLessThan(0.5);
});
