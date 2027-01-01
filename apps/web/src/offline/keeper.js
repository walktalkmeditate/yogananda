/** A signal too weak to answer within this counts as none, if the page is kept. */
const PATIENCE_MS = 3000;
/** Pages that are kept once they have been opened. Any address that is neither one of these nor kept with the altar may be a short link, and is never touched. */
const ONCE_OPENED = /^\/(?:book|day)\//;
const READ = "read";
const NO_SIGNAL = "/no-signal/";
/** Recordings that a visitor keeps for when there is no signal. src/book/keeping.ts puts them on this shelf, under these addresses. */
const VOICE = "voice";
const KEPT = "/kept";

/**
 * Keeps the altar on the phone, so that it opens with no signal, and any other page once it has been opened. The build
 * copies this file into the service worker as it is, so it can't import anything.
 *
 * @param {ServiceWorkerGlobalScope} here
 * @param {{ version: string, needs: string[], atOnce: string[] }} altar `atOnce` are the pages that never wait for the network.
 */
export function keepTheAltar(here, { version, needs, atOnce }) {
  const { caches } = here;
  const ours = `altar-${version}`;

  /** @param {string} address @param {Response} answer */
  const keep = async (address, answer) => {
    if (answer.ok) await (await caches.open(READ)).put(address, answer);
  };

  /** What was kept, or just the part of it that was asked for: a player takes nothing else. @param {Response} whole @param {string | null} range */
  const partOf = async (whole, range) => {
    const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(range ?? "") ?? [];
    if (from === undefined) return whole;
    const sound = await whole.blob();
    const [start, end] = [Number(from), Math.min(to ? Number(to) : Infinity, sound.size - 1)];
    const part = sound.slice(start, end + 1);
    return new Response(part, {
      status: 206,
      headers: { "Accept-Ranges": "bytes", "Content-Length": String(part.size), "Content-Range": `bytes ${start}-${end}/${sound.size}`, "Content-Type": whole.headers.get("Content-Type") ?? "audio/mpeg" },
    });
  };

  /** Files whose names change whenever they do. @param {FetchEvent} event @param {string} path */
  const file = async (event, path) => {
    const kept = await caches.match(path);
    if (kept) return partOf(kept, event.request.headers.get("Range"));
    const answer = await here.fetch(event.request);
    event.waitUntil(keep(path, answer.clone()));
    return answer;
  };

  /** A page, or a list that a page asks for. @param {FetchEvent} event @param {string} path */
  const page = async (event, path) => {
    /* The altars were kept together with all of their files, so they open at once. Any other page would show a visitor the one from before the site changed. Once a newer version is here, and only waits for the last page of this one to close, the network has the newer page. */
    const isLatest = !here.registration.waiting;
    const whole = isLatest && atOnce.includes(path) && (await (await caches.open(ours)).match(path));
    if (whole) return whole;
    const asked = here.fetch(event.request);
    const kept = await caches.match(path);
    if (!needs.includes(path)) event.waitUntil(asked.then((answer) => keep(path, answer.clone())).catch(() => undefined));
    if (!kept) return asked.catch(async () => (await caches.match(NO_SIGNAL)) ?? Response.error());
    const answered = asked.then((answer) => (answer.status >= 500 ? kept : answer)).catch(() => kept);
    /** @type {Promise<Response>} */
    const waited = new Promise((done) => setTimeout(() => done(kept), PATIENCE_MS));
    return Promise.race([answered, waited]);
  };

  /** A recording from the shelf, or from the site if it is no longer there. @param {FetchEvent} event @param {string} path */
  const recording = async (event, path) => {
    const { headers } = event.request;
    const whole = await (await caches.open(VOICE)).match(path);
    return whole ? partOf(whole, headers.get("Range")) : here.fetch(path.slice(KEPT.length), { headers });
  };

  /** Lets go of the versions before this one, except for the files that a page opened under them still needs. */
  const tidy = async () => {
    const read = await caches.open(READ);
    for (const name of await caches.keys()) {
      if ([ours, READ, VOICE].includes(name)) continue;
      const old = await caches.open(name);
      for (const { url } of await old.keys()) {
        const { pathname } = new URL(url);
        const answer = await old.match(pathname);
        if (answer && pathname.startsWith("/_astro/")) await read.put(pathname, answer);
      }
      await caches.delete(name);
    }
    const paths = (await read.keys()).map(({ url }) => new URL(url).pathname);
    /** @param {string} path */
    const textOf = async (path) => (/\.(?!css$|js$)\w+$/.test(path) ? "" : ((await (await read.match(path))?.text()) ?? ""));
    const texts = await Promise.all(paths.map(async (path) => ({ path, text: await textOf(path) })));
    for (const path of paths) {
      const file = path.split("/_astro/")[1];
      if (file && !texts.some((other) => other.path !== path && other.text.includes(file))) await read.delete(path);
    }
  };

  here.addEventListener("install", (event) => {
    event.waitUntil(caches.open(ours).then((shelf) => shelf.addAll(needs)));
  });

  here.addEventListener("activate", (event) => {
    event.waitUntil(tidy().then(() => here.clients.claim()));
  });

  here.addEventListener("fetch", (event) => {
    const { method, mode, url } = event.request;
    const { origin, pathname } = new URL(url);
    if (method !== "GET" || origin !== here.location.origin) return;
    if (pathname.startsWith(`${KEPT}/voice/`)) event.respondWith(recording(event, pathname));
    else if (needs.includes(pathname) && pathname.endsWith(".json")) event.respondWith(page(event, pathname));
    else if (pathname.startsWith("/_astro/") || (mode !== "navigate" && needs.includes(pathname))) event.respondWith(file(event, pathname));
    else if (mode === "navigate" && (needs.includes(pathname) || ONCE_OPENED.test(pathname))) event.respondWith(page(event, pathname));
  });
}
