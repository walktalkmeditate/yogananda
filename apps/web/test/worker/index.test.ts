import { createExecutionContext, env } from "cloudflare:test";
import { afterEach, expect, it, vi } from "vitest";
import worker from "../../worker/index";

const NOT_THERE = "There is no page here.";
/** The site's files, which answer anything they don't have with their own page for that. */
const files = (answer: () => Response): typeof env => ({ ...env, ASSETS: { fetch: async () => answer() } as unknown as Fetcher });
const ask = (path: string, site = files(() => new Response(NOT_THERE, { status: 404 }))): Promise<Response> =>
  worker.fetch(new Request(`https://yogananda.app${path}`), site, createExecutionContext());

afterEach(() => void vi.restoreAllMocks());

it.each(["/radio", "/d/rama", "/_og/radio.png"])("no longer knows the old link %s", async (path) => {
  const answer = await ask(path);
  expect([answer.status, await answer.text()]).toEqual([404, NOT_THERE]);
});

it("says so when a recording isn't there", async () => {
  expect((await ask("/voice/nobody.mp3")).status).toBe(404);
});

it("says nothing about what went wrong, and keeps it for the author", async () => {
  const kept = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const answer = await ask("/voice/01-01.mp3", files(() => { throw new Error("the shelf fell down"); }));
  expect([answer.status, await answer.text()]).toEqual([500, "Internal error"]);
  expect(kept).toHaveBeenCalledWith("yogananda worker error", expect.objectContaining({ message: "the shelf fell down" }));
});

it("lets the apps hear a recording, and read nothing else", async () => {
  const shelf = files(() => new Response("here"));
  expect((await ask("/voice/01-01.json", shelf)).headers.get("Access-Control-Allow-Origin")).toBe("*");
  expect((await ask("/saved/", shelf)).headers.get("Access-Control-Allow-Origin")).toBeNull();
});

it("knows where to ask who else sits", async () => {
  expect((await ask("/api/together")).status).toBe(405);
});
