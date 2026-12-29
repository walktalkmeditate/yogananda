import { createReadStream, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage } from "node:http";
import { createRequire } from "node:module";
import { join } from "node:path";
import { captionOf } from "@yogananda/core";
import { check } from "../check.ts";
import { findRoot, load } from "../load.ts";
import { type Candidate, NO_PICKS, type Picks, withPick } from "./picks.ts";

const PORT = 8790;
/** How many of the 366 lines each master carries, from what each one left us. */
const SHARES: Record<string, number> = { jesus: 82, babaji: 38, "lahiri-mahasaya": 48, "sri-yukteswar": 90, yogananda: 108 };

const root = findRoot(process.cwd());
const folder = join(root, "private", "lines");
const picksFile = join(folder, "picks.json");
const font = createRequire(import.meta.url).resolve("@fontsource-variable/eczar/files/eczar-latin-wght-normal.woff2");

const content = load(root);
const lines = JSON.parse(readFileSync(join(folder, "candidates.json"), "utf8")) as Candidate[];
const problems = check({ ...content, stories: [], lines: lines.map((line) => ({ ...line, day: "01-01" })) }).filter(
  (problem) => !problem.endsWith("has two lines"),
);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
let picks: Picks = existsSync(picksFile) ? (JSON.parse(readFileSync(picksFile, "utf8")) as Picks) : NO_PICKS;

const year = () => ({
  masters: content.masters.map(({ id, name, picture }) => ({ id, name, alt: picture.alt, share: SHARES[id] })),
  lines: lines.map((line) => ({ ...line, caption: captionOf({ ...line, day: "" }, content.sources[line.source]!.title) })),
  picks,
});

async function bodyOf(request: IncomingMessage): Promise<string> {
  let body = "";
  for await (const piece of request) {
    body += piece;
    if (body.length > 20_000) throw new Error("Too long");
  }
  return body;
}

const server = createServer(async (request, response) => {
  const send = (status: number, type: string, body: string) => response.writeHead(status, { "content-type": type }).end(body);
  const here = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];
  if (!here.includes(request.headers.host ?? "")) return send(403, "text/plain", "Only from this computer");

  const path = request.url ?? "/";
  if (request.method === "POST" && path === "/pick") {
    if (request.headers["content-type"] !== "application/json") return send(415, "text/plain", "JSON only");
    try {
      const changed = withPick(picks, JSON.parse(await bodyOf(request)), lines);
      writeFileSync(`${picksFile}.new`, `${JSON.stringify(changed, null, 1)}\n`);
      renameSync(`${picksFile}.new`, picksFile);
      picks = changed;
      return send(200, "text/plain", "Saved");
    } catch (error) {
      return send(400, "text/plain", error instanceof Error ? error.message : "Not saved");
    }
  }
  if (path === "/") return send(200, "text/html; charset=utf-8", readFileSync(join(import.meta.dirname, "page.html"), "utf8"));
  if (path === "/year.json") return send(200, "application/json", JSON.stringify(year()));
  if (path === "/eczar.woff2") return createReadStream(font).pipe(response);
  const master = content.masters.find(({ id }) => path === `/${id}.jpg`);
  if (master) return createReadStream(join(root, "private", "photos", master.picture.file)).pipe(response);
  return send(404, "text/plain", "Nothing here");
});

server.listen(PORT, "127.0.0.1", () => console.log(`Pick the year's lines at http://localhost:${PORT}`));
