/**
 * Photographs each place of the site as it looks when nobody touches it, for the pictures that are shown when a page is shared.
 *
 *   CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tools/cards/take.mjs http://localhost:8799 [place…]
 *
 * The site has to be running there. They go to private/cards/, because the masters' portraits are in them, and apps/web/src/cards/card.ts puts words on them.
 */
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const sharp = createRequire(join(root, "apps/web/"))("sharp");
const [WIDE, HIGH] = [1200, 630];
/* An ordinary day, with every lamp lit and the colors already there. */
const AT = "lit&color=1&day=05-04";
const PLACES = {
  altar: `?hour=18.2&${AT}`,
  jesus: `jesus/?hour=17.7&${AT}`,
  babaji: `babaji/?hour=18.2&${AT}`,
  "lahiri-mahasaya": `lahiri-mahasaya/?hour=17.9&${AT}`,
  "sri-yukteswar": `sri-yukteswar/?hour=17.8&${AT}`,
  yogananda: `yogananda/?hour=17.7&${AT}`,
  within: `within/?${AT}&still`,
  mala: "mala/",
  year: "year/",
  map: "book/map/",
};
/** What a visitor has done before the picture is taken: on the map, every chapter is finished, so every lamp is lit. */
const DONE = { map: `localStorage["altar.finished"] = JSON.stringify(Array.from({ length: 48 }, (_, i) => i + 1))` };
const HIDDEN = "nav, .sea, .corner, .beside, .said, .spots, .name, .standing-said, [data-look-control] { display: none !important; } * { cursor: none !important; }";
/* The beads hang to the left, where the pictures of the others are, and the year leaves room above its lamps for words. */
const MOVED = { mala: "canvas { translate: -300px 0; }", year: "header { visibility: hidden; }" };
const SETTLES_MS = 9000;
const pause = (ms) => new Promise((done) => setTimeout(done, ms));

const [base, ...asked] = process.argv.slice(2);
const chrome = spawn(process.env.CHROME, ["--headless=new", "--use-angle=metal", "--enable-gpu", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${mkdtempSync(join(tmpdir(), "cards-"))}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const address = await new Promise((done) => {
  let said = "";
  chrome.stderr.on("data", (more) => {
    said += more;
    const found = said.match(/ws:\/\/\S+/);
    if (found) done(found[0]);
  });
});
const pages = await (await fetch(`http://${new URL(address).host}/json/list`)).json();
const line = new WebSocket(pages.find(({ type }) => type === "page").webSocketDebuggerUrl);
await new Promise((done) => line.addEventListener("open", done, { once: true }));
const waiting = new Map();
line.addEventListener("message", ({ data }) => {
  const { id, result, error } = JSON.parse(data);
  waiting.get(id)?.(error ? Promise.reject(new Error(error.message)) : result);
  waiting.delete(id);
});
let sent = 0;
const send = (method, params = {}) => new Promise((done) => {
  sent += 1;
  waiting.set(sent, done);
  line.send(JSON.stringify({ id: sent, method, params }));
});

await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: WIDE, height: HIGH, deviceScaleFactor: 2, mobile: false });
for (const place of asked.length ? asked : Object.keys(PLACES)) {
  await send("Page.navigate", { url: `${base}/${PLACES[place]}` });
  await pause(1500);
  if (DONE[place]) {
    await send("Runtime.evaluate", { expression: DONE[place] });
    await send("Page.reload");
    await pause(1500);
  }
  await send("Runtime.evaluate", { expression: `document.head.append(Object.assign(document.createElement("style"), { textContent: ${JSON.stringify(HIDDEN + (MOVED[place] ?? ""))} }))` });
  await pause(SETTLES_MS);
  const { data } = await send("Page.captureScreenshot", { format: "png" });
  const { size } = await sharp(Buffer.from(data, "base64")).resize(WIDE, HIGH).webp({ quality: 88 }).toFile(join(root, `private/cards/${place}.webp`));
  console.log(place, `${size >> 10} KB`);
}
chrome.kill();
process.exit(0);
