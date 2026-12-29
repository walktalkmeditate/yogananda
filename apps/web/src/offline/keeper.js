/** A signal too weak to answer within this counts as none, if the page is kept. */
const PATIENCE_MS = 3000;
/** Pages that are kept once they have been opened. Any address that is neither one of these nor kept with the altar may be a short link, and is never touched. */
const ONCE_OPENED = /^\/(?:book|day)\//;
const READ = "read";
const NO_SIGNAL = "/no-signal/";

/**
 * Keeps the altar on the phone, so that it opens with no signal, and any other page once it has been opened. The build
 * copies this file into the service worker as it is, so it can't import anything.
 *
 * @param {ServiceWorkerGlobalScope} here
 * @param {{ version: string, needs: string[] }} altar
 */
export function keepTheAltar(here, { version, needs }) {
  const { caches } = here;
  const ours = `altar-${version}`;

  /** @param {string} address @param {Response} answer */
  const keep = async (address, answer) => {
    if (answer.ok) await (await caches.open(READ)).put(address, answer);
  };

  /** Files whose names change whenever they do. @param {FetchEvent} event @param {string} path */
  const file = async (event, path) => {
    const kept = await caches.match(path);
    if (kept) return kept;
    const answer = await here.fetch(event.request);
    event.waitUntil(keep(path, answer.clone()));
    return answer;
  };

  /** @param {FetchEvent} event @param {string} path */
  const page = async (event, path) => {
    const asked = here.fetch(event.request);
    const kept = await caches.match(path);
    if (!needs.includes(path)) event.waitUntil(asked.then((answer) => keep(path, answer.clone())).catch(() => undefined));
    if (!kept) return asked.catch(async () => (await caches.match(NO_SIGNAL)) ?? Response.error());
    const answered = asked.then((answer) => (answer.status >= 500 ? kept : answer)).catch(() => kept);
    /** @type {Promise<Response>} */
    const waited = new Promise((done) => setTimeout(() => done(kept), PATIENCE_MS));
    return Promise.race([answered, waited]);
  };

  /** Lets go of the versions before this one, except for the files that a page opened under them still needs. */
  const tidy = async () => {
    const read = await caches.open(READ);
    for (const name of await caches.keys()) {
      if (name === ours || name === READ) continue;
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
    if (pathname.startsWith("/_astro/") || (mode !== "navigate" && needs.includes(pathname))) event.respondWith(file(event, pathname));
    else if (mode === "navigate" && (needs.includes(pathname) || ONCE_OPENED.test(pathname))) event.respondWith(page(event, pathname));
  });
}
