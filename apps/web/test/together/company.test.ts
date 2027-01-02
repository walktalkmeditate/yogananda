import { beforeEach, expect, test } from "vitest";
import { ALWAYS, Company } from "../../src/together/company.ts";

let asked: { key: string; minutes: number }[];
let there: string[] | undefined;
let kept: Map<string, unknown>;
let keys: number;
let now: number;
const company = (): Company =>
  new Company({
    recall: <T>(key: string, otherwise: T) => (kept.has(key) ? (kept.get(key) as T) : otherwise),
    keep: (key, value) => void kept.set(key, value),
    now: () => now,
    newKey: () => `key ${(keys += 1)}`,
    ask: async (key, minutes) => {
      asked.push({ key, minutes });
      return there;
    },
  });
const STICK = { at: 1000, left: 20 };
/** So many seconds pass, one after another. */
async function pass(one: Company, seconds: number, stick: { at: number; left: number } | null = STICK): Promise<void> {
  for (let i = 0; i < seconds; i += 1) {
    one.step(stick ?? undefined, 1);
    await Promise.resolve();
  }
}
const burning = (one: Company): string[] => one.lamps.filter(({ lit }) => lit > 0.5).map(({ id }) => id);

beforeEach(() => {
  [asked, there, kept, keys, now] = [[], [], new Map(), 0, 1_000_000];
});

test("whoever hasn't lit the small lamp says nothing and sees nobody", async () => {
  const one = company();
  await pass(one, 100);
  expect([asked, one.lamps]).toEqual([[], []]);
});
test("a lamp that is lit before the incense waits for it", async () => {
  const one = company();
  one.light(true);
  for (let i = 0; i < 90; i += 1) one.step(undefined, 1);
  expect([asked, one.lamps]).toEqual([[], []]);
});
test("the lamps of the five burn there for everybody, even with no signal", async () => {
  there = undefined;
  const one = company();
  one.light(true);
  await pass(one, 30);
  expect(burning(one)).toEqual(ALWAYS);
});
test("the lamps of others come, and go out when they rise", async () => {
  there = ["a", "b"];
  const one = company();
  one.light(true);
  await pass(one, 59);
  expect(burning(one)).toEqual([...ALWAYS, "a", "b"]);
  there = ["b"];
  await pass(one, 20);
  expect(burning(one)).toEqual([...ALWAYS, "b"]);
});
test("it says so once a minute, and how long the stick still burns", async () => {
  const one = company();
  one.light(true);
  await pass(one, 130);
  expect(asked).toEqual(Array(3).fill({ key: "key 1", minutes: 20 }));
});
test("a stick that is broken shorter is told at once", async () => {
  const one = company();
  one.light(true);
  await pass(one, 3);
  await pass(one, 3, { at: 1000, left: 5 });
  expect(asked.map(({ minutes }) => minutes)).toEqual([20, 5]);
});
test("whoever rises takes their lamp along, and the night is empty again", async () => {
  there = ["a"];
  const one = company();
  one.light(true);
  await pass(one, 20);
  for (let i = 0; i < 10; i += 1) one.step(undefined, 1);
  expect([asked.at(-1), one.lamps]).toEqual([{ key: "key 1", minutes: 0 }, []]);
});
test("whoever rises with no signal takes their lamp along as soon as there is one, on any page", async () => {
  const one = company();
  one.light(true);
  await pass(one, 2);
  there = undefined;
  await pass(one, 30, null);
  const before = asked.length;
  there = [];
  await pass(company(), 60, null);
  expect(asked.slice(before)).toEqual([{ key: "key 1", minutes: 0 }]);
});
test("a lamp that must have gone out by itself is forgotten", async () => {
  const one = company();
  one.light(true);
  await pass(one, 2);
  there = undefined;
  await pass(one, 2, null);
  const before = asked.length;
  now += 21 * 60_000;
  for (let i = 0; i < 60; i += 1) one.step(undefined, 1);
  expect(asked).toHaveLength(before);
});
test("another page of the same sitting goes on with the same lamp", async () => {
  const first = company();
  first.light(true);
  await pass(first, 2);
  await pass(company(), 2);
  expect(asked.map(({ key }) => key)).toEqual(["key 1", "key 1"]);
});
test("the next sitting has a lamp of its own, so that nobody can tell it is the same person", async () => {
  const one = company();
  one.light(true);
  await pass(one, 2);
  one.step(undefined, 1);
  await pass(one, 2, { at: 9000, left: 20 });
  expect(asked.map(({ key }) => key)).toEqual(["key 1", "key 1", "key 2"]);
});
