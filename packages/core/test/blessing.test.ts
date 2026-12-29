import { expect, it } from "vitest";
import { Blessing } from "../src/blessing.ts";

const STEP = 1 / 30;
const pass = (blessing: Blessing, hands: boolean, seconds: number) => {
  for (let i = 0; i < seconds / STEP; i += 1) blessing.step(hands, STEP);
};

it("gathers light under hands that are held to the flame", () => {
  const blessing = new Blessing();
  pass(blessing, true, 1);
  expect(blessing.light).toBeGreaterThan(0.3);
  pass(blessing, true, 2);
  expect(blessing.light).toBe(1);
  expect(blessing.received).toBe(true);
});
it("lasts as long as the hands stay", () => {
  const blessing = new Blessing();
  pass(blessing, true, 60);
  expect(blessing.over).toBe(false);
});
it("ends a little after they carry the light away", () => {
  const blessing = new Blessing();
  pass(blessing, true, 3);
  pass(blessing, false, 0.5);
  expect(blessing.over).toBe(false);
  pass(blessing, false, 2);
  expect(blessing.over).toBe(true);
});
it("doesn't end at a touch that was too short to receive anything", () => {
  const blessing = new Blessing();
  pass(blessing, true, 0.3);
  pass(blessing, false, 3);
  expect(blessing.over).toBe(false);
});
it("ends by itself if no hands come", () => {
  const blessing = new Blessing();
  pass(blessing, false, 13);
  expect(blessing.over).toBe(false);
  pass(blessing, false, 3);
  expect(blessing.over).toBe(true);
});
it("isn't kept waiting by touches that receive nothing", () => {
  const blessing = new Blessing();
  for (let i = 0; i < 9; i += 1) {
    pass(blessing, true, 0.1);
    pass(blessing, false, 2);
  }
  expect(blessing.over).toBe(true);
});
