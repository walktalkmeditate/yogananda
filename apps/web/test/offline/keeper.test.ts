import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { keepTheAltar } from "../../src/offline/keeper.js";

const SITE = "https://altar.test";
const at = (path: string) => new URL(path, SITE).href;

/** The browser's caches, by name. */
class Shelves {
  readonly all = new Map<string, Map<string, Response>>();
  constructor(private readonly get: (address: string) => Promise<Response>) {}
  async open(name: string) {
    const shelf = this.all.get(name) ?? new Map<string, Response>();
    this.all.set(name, shelf);
    return {
      addAll: async (paths: string[]) => {
        for (const path of paths) shelf.set(at(path), await this.get(at(path)));
      },
      put: async (path: string, answer: Response) => void shelf.set(at(path), answer),
      match: async (path: string) => shelf.get(at(path))?.clone(),
      keys: async () => [...shelf.keys()].map((url) => ({ url })),
      delete: async (path: string) => shelf.delete(at(path)),
    };
  }
  async match(path: string) {
    for (const shelf of this.all.values()) if (shelf.has(at(path))) return shelf.get(at(path))!.clone();
    return undefined;
  }
  keys = async () => [...this.all.keys()];
  delete = async (name: string) => this.all.delete(name);
}

let site: Record<string, string>;
let network: "up" | "down" | "slow" | "in trouble";
let shelves: Shelves;
const ask = async (address: string): Promise<Response> => {
  if (network === "down") throw new TypeError("no network");
  if (network === "slow") return new Promise(() => undefined);
  if (network === "in trouble") return new Response("sorry", { status: 503 });
  const { pathname } = new URL(address);
  return pathname in site ? new Response(site[pathname]) : new Response("not here", { status: 404 });
};

/** A browser with the worker in it, for one version of the site. Of the pages it keeps, only the altar opens at once. */
function browser(version: string, needs: string[]) {
  const heard: Record<string, (event: unknown) => void> = {};
  const scope = {
    addEventListener: (name: string, listener: (event: unknown) => void) => (heard[name] = listener),
    caches: shelves,
    fetch: (asked: string | { url: string }) => ask(typeof asked === "string" ? at(asked) : asked.url),
    location: { origin: SITE },
    registration: { waiting: null as object | null },
    clients: { claim: async () => undefined },
  };
  keepTheAltar(scope as unknown as Parameters<typeof keepTheAltar>[0], { version, needs, atOnce: ["/"] });
  const happen = async (name: string, more: object = {}) => {
    const until: Promise<unknown>[] = [];
    let answer: Promise<Response> | undefined;
    heard[name]!({ ...more, waitUntil: (work: Promise<unknown>) => until.push(work), respondWith: (given: Promise<Response>) => (answer = given) });
    return { until, answer };
  };
  return {
    /** A newer version has come, and waits until no page of this one is open. */
    isFollowed: () => void (scope.registration.waiting = {}),
    start: async () => {
      for (const name of ["install", "activate"]) await Promise.all((await happen(name)).until);
    },
    /** What a player gets when it asks for a part of a recording. */
    hear: async (path: string, range?: string) => {
      const { answer } = await happen("fetch", { request: { url: at(path), mode: "no-cors", method: "GET", headers: new Headers(range ? { Range: range } : {}) } });
      return (await answer)!;
    },
    /** What the worker answers, or nothing if it leaves the request to the browser. */
    get: async (path: string, mode = "navigate", method = "GET") => {
      const { answer } = await happen("fetch", { request: { url: new URL(path, SITE).href, mode, method, headers: new Headers() } });
      return answer && (await answer).text();
    },
  };
}

beforeEach(() => {
  site = { "/": "the altar", "/_astro/run.1.js": "the flames", "/book/7/": "chapter seven", "/_astro/book.1.css": "its look" };
  network = "up";
  shelves = new Shelves(ask);
});
afterEach(() => void vi.useRealTimers());

test("the altar opens with no signal", async () => {
  const phone = browser("1", ["/", "/_astro/run.1.js"]);
  await phone.start();
  network = "down";
  expect(await phone.get("/")).toBe("the altar");
  expect(await phone.get("/_astro/run.1.js", "cors")).toBe("the flames");
});

test("every page that is kept with the altar opens with no signal", async () => {
  site["/anything/"] = "a page of its own";
  const phone = browser("1", ["/", "/anything/"]);
  await phone.start();
  network = "down";
  expect(await phone.get("/anything/")).toBe("a page of its own");
});

test("so does whatever those pages ask for", async () => {
  site["/signs.json"] = "all the signs";
  const phone = browser("1", ["/", "/signs.json"]);
  await phone.start();
  network = "down";
  expect(await phone.get("/signs.json", "cors")).toBe("all the signs");
});

test("an address with something after the question mark is the same page", async () => {
  const phone = browser("1", ["/"]);
  await phone.start();
  network = "down";
  expect(await phone.get("/?hour=20")).toBe("the altar");
});

test("the altar opens at once, without waiting for the network", async () => {
  const phone = browser("1", ["/"]);
  await phone.start();
  network = "slow";
  vi.useFakeTimers();
  expect(await phone.get("/")).toBe("the altar");
});

test("a page of words that is kept with the altar is today's if there is a signal", async () => {
  site["/book/"] = "a plain list";
  const phone = browser("1", ["/", "/book/"]);
  await phone.start();
  site["/book/"] = "a pillar of lamps";
  expect(await phone.get("/book/")).toBe("a pillar of lamps");
  network = "down";
  expect(await phone.get("/book/")).toBe("a plain list");
});

test("what a page asks for under a name that never changes is today's too", async () => {
  site["/signs.json"] = "a bowl like a circle";
  const phone = browser("1", ["/", "/signs.json"]);
  await phone.start();
  site["/signs.json"] = "a bowl with a mouth";
  expect(await phone.get("/signs.json", "cors")).toBe("a bowl with a mouth");
});

test("the altar comes from the network once a newer version of it is waiting", async () => {
  const phone = browser("1", ["/"]);
  await phone.start();
  site["/"] = "the altar, mended";
  expect(await phone.get("/")).toBe("the altar");
  phone.isFollowed();
  expect(await phone.get("/")).toBe("the altar, mended");
});

test("a chapter that was opened before is today's if there is a signal, and not the one that was kept", async () => {
  const phone = browser("1", ["/"]);
  await phone.start();
  await phone.get("/book/7/");
  site["/book/7/"] = "chapter seven, mended";
  expect(await phone.get("/book/7/")).toBe("chapter seven, mended");
});

test("when the signal is too weak to answer, a chapter opens anyway after a moment", async () => {
  const phone = browser("1", ["/"]);
  await phone.start();
  await phone.get("/book/7/");
  network = "slow";
  vi.useFakeTimers();
  const opened = phone.get("/book/7/");
  await vi.advanceTimersByTimeAsync(3000);
  expect(await opened).toBe("chapter seven");
});

test("when the site itself is in trouble, the kept altar opens", async () => {
  const phone = browser("1", ["/"]);
  await phone.start();
  network = "in trouble";
  expect(await phone.get("/")).toBe("the altar");
});

test("a chapter that was opened once can be read again with no signal", async () => {
  const phone = browser("1", ["/"]);
  await phone.start();
  await phone.get("/book/7/");
  await phone.get("/_astro/book.1.css", "no-cors");
  network = "down";
  expect(await phone.get("/book/7/")).toBe("chapter seven");
  expect(await phone.get("/_astro/book.1.css", "no-cors")).toBe("its look");
});

test("a page that was never opened says that it needs a signal", async () => {
  site["/no-signal/"] = "it needs a signal";
  const phone = browser("1", ["/", "/no-signal/"]);
  await phone.start();
  network = "down";
  expect(await phone.get("/book/7/")).toBe("it needs a signal");
});

test("a page that isn't there isn't kept", async () => {
  const phone = browser("1", ["/"]);
  await phone.start();
  await phone.get("/book/99/");
  expect(await shelves.match("/book/99/")).toBeUndefined();
});

test.each([
  ["a short link", "/d/someone", "navigate", "GET"],
  ["another short link", "/retreat", "navigate", "GET"],
  ["a recording", "/voice/01-01.mp3", "no-cors", "GET"],
  ["something being sent", "/", "navigate", "POST"],
  ["another site", "https://elsewhere.test/", "navigate", "GET"],
])("%s is left to the browser", async (_, path, mode, method) => {
  const phone = browser("1", ["/"]);
  await phone.start();
  expect(await phone.get(path, mode, method)).toBeUndefined();
});

test("a new version takes the place of the old", async () => {
  await browser("1", ["/"]).start();
  await browser("2", ["/"]).start();
  expect((await shelves.keys()).filter((name) => name.startsWith("altar-"))).toEqual(["altar-2"]);
});

/** A chapter is read under one version of the site, and then the site changes. */
async function readThenUpdate() {
  site["/book/7/"] = 'chapter seven <link href="/_astro/book.1.css"><script src="/_astro/keep.1.js">';
  site["/_astro/keep.1.js"] = "how it remembers";
  const before = browser("1", ["/", "/_astro/run.1.js", "/_astro/keep.1.js"]);
  await before.start();
  await before.get("/book/7/");
  await before.get("/_astro/book.1.css", "no-cors");
  site = { "/": "the altar, mended", "/_astro/run.2.js": "better flames" };
  const after = browser("2", ["/", "/_astro/run.2.js"]);
  await after.start();
  network = "down";
  return after;
}

test("a chapter opened before the site changed still opens, with the files it was made with", async () => {
  const phone = await readThenUpdate();
  expect(await phone.get("/book/7/")).toContain("chapter seven");
  expect(await phone.get("/_astro/book.1.css", "no-cors")).toBe("its look");
  expect(await phone.get("/_astro/keep.1.js", "cors")).toBe("how it remembers");
});

test("files that no kept page needs any more are let go", async () => {
  await readThenUpdate();
  expect(await shelves.match("/_astro/run.1.js")).toBeUndefined();
});

const RECORDING = "/kept/voice/chapter-7.mp3";
const keepRecording = async () => (await shelves.open("voice")).put(RECORDING, new Response("0123456789", { headers: { "Content-Type": "audio/mpeg" } }));

test("a kept recording is heard with no signal", async () => {
  const phone = browser("1", ["/"]);
  await keepRecording();
  network = "down";
  const answer = await phone.hear(RECORDING);
  expect([answer.status, await answer.text()]).toEqual([200, "0123456789"]);
});

test.each([
  ["bytes=0-1", "bytes 0-1/10", "01"],
  ["bytes=4-", "bytes 4-9/10", "456789"],
  ["bytes=8-99", "bytes 8-9/10", "89"],
])("a player that asks for %s gets just that", async (range, sent, words) => {
  const phone = browser("1", ["/"]);
  await keepRecording();
  const answer = await phone.hear(RECORDING, range);
  expect([answer.status, answer.headers.get("Content-Range"), answer.headers.get("Content-Length"), await answer.text()]).toEqual([206, sent, String(words.length), words]);
});

test("a recording that was let go is heard from the site", async () => {
  site["/voice/chapter-7.mp3"] = "from the site";
  const phone = browser("1", ["/"]);
  expect(await (await phone.hear(RECORDING)).text()).toBe("from the site");
});

test("kept recordings stay when the site changes", async () => {
  await browser("1", ["/"]).start();
  await keepRecording();
  const phone = browser("2", ["/"]);
  await phone.start();
  network = "down";
  expect((await phone.hear(RECORDING)).status).toBe(200);
});

test("a player gets just the part it asks for of a sound that comes with the altar", async () => {
  site["/voice/bell.mp3"] = "0123456789";
  const phone = browser("1", ["/", "/voice/bell.mp3"]);
  await phone.start();
  network = "down";
  const answer = await phone.hear("/voice/bell.mp3", "bytes=0-1");
  expect([answer.status, await answer.text()]).toEqual([206, "01"]);
});
