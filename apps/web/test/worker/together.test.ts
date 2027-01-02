import { env as bound } from "cloudflare:workers";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import schema from "../../migrations/0005_lamps.sql?raw";
import { answerTogether } from "../../worker/together";
import type { Env } from "../../worker/types";

const key = (letter: string): string => letter.repeat(43);
let env: Env;
const post = (body: unknown, method = "POST"): Promise<Response | undefined> => {
  const text = typeof body === "string" ? body : JSON.stringify(body);
  return answerTogether(new Request("https://yogananda.app/api/together", { method, ...(method === "POST" && { body: text }) }), env);
};
const sit = async (letter: string, minutes = 20): Promise<string[]> => ((await (await post({ key: key(letter), minutes }))!.json()) as { lamps: string[] }).lamps;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  env = { ...bound } as unknown as Env;
  await bound.DB.exec("DROP TABLE IF EXISTS lamps");
  await bound.DB.exec(schema.replaceAll(/--.*$/gm, "").replaceAll(/\s+/g, " ").trim());
});
afterEach(() => vi.useRealTimers());

test("whoever sits sees the lamps of the others, and not their own", async () => {
  expect(await sit("a")).toEqual([]);
  expect(await sit("b")).toHaveLength(1);
  expect(await sit("a")).toHaveLength(1);
});
test("nobody learns from a lamp what could put it out", async () => {
  await sit("a");
  expect((await sit("b"))[0]).toMatch(/^[0-9a-f]{16}$/);
});
test("a lamp burns as long as its incense, though its phone is locked, and is then forgotten", async () => {
  await sit("a", 20);
  vi.setSystemTime(Date.now() + 19 * 60_000);
  expect(await sit("b")).toHaveLength(1);
  vi.setSystemTime(Date.now() + 2 * 60_000);
  expect(await sit("b")).toEqual([]);
  expect(await bound.DB.prepare("SELECT count(*) AS many FROM lamps").first("many")).toBe(1);
});
test("whoever rises takes their lamp along", async () => {
  await sit("a");
  await sit("a", 0);
  expect(await sit("b")).toEqual([]);
});
test("a stick that was broken shorter goes out sooner", async () => {
  await sit("a", 60);
  await sit("a", 5);
  vi.setSystemTime(Date.now() + 6 * 60_000);
  expect(await sit("b")).toEqual([]);
});
test("the night stays a night, however many sit", async () => {
  for (const letter of "abcdefghijklmnopqrstuvwxyzABCDEF") await sit(letter);
  expect(await sit("Z")).toHaveLength(24);
});
test("a house that lights too many new lamps waits, and the ones that burn stay", async () => {
  await sit("a", 5);
  env = { ...env, NEW_LAMPS: { limit: async () => ({ success: false }) } };
  await sit("b");
  await sit("a", 20);
  vi.setSystemTime(Date.now() + 10 * 60_000);
  expect(await sit("c")).toHaveLength(1);
});
test("a lamp that burns stays, however many others there are", async () => {
  await sit("a", 5);
  await bound.DB.prepare("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 20000) INSERT INTO lamps (id, until) SELECT 'z' || i, ? FROM n").bind(Date.now() + 99 * 60_000).run();
  await sit("a", 20);
  await sit("b", 20);
  const { results } = await bound.DB.prepare("SELECT until FROM lamps WHERE id NOT LIKE 'z%'").all<{ until: number }>();
  expect(results.map(({ until }) => Math.round((until - Date.now()) / 60_000))).toEqual([20]);
});
test("nothing else is taken", async () => {
  const answers = await Promise.all([post("no"), post({ key: "short", minutes: 5 }), post({ key: key("a"), minutes: 181 }), post({ key: key("a"), minutes: "5" }), post({ key: key("a"), minutes: 5, more: "x".repeat(20_000) })]);
  expect(answers.map((one) => one!.status)).toEqual([400, 400, 400, 400, 400]);
  expect((await post(undefined, "GET"))!.status).toBe(405);
});
test("the apps may ask from their own address", async () => {
  expect((await post({ key: key("a"), minutes: 5 }))!.headers.get("Access-Control-Allow-Origin")).toBe("*");
});
test("whoever asks too often is told to slow down", async () => {
  env = { ...env, TOGETHER: { limit: async () => ({ success: false }) } };
  expect((await post({ key: key("a"), minutes: 5 }))!.status).toBe(429);
});
