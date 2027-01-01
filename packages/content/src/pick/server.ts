import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { createRequire } from "node:module";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { captionOf } from "@yogananda/core";
import { check } from "../check.ts";
import { load } from "../load.ts";
import { type Candidate, NO_PICKS, type Picks, withPick } from "./picks.ts";

/** How many of the 366 lines each master carries, from what each one left us. */
const SHARES: Record<string, number> = { jesus: 82, babaji: 38, "lahiri-mahasaya": 48, "sri-yukteswar": 90, yogananda: 108 };

const TOO_LONG = 20_000;
const font = createRequire(import.meta.url).resolve("@fontsource-variable/eczar/files/eczar-latin-wght-normal.woff2");

async function bodyOf(request: IncomingMessage): Promise<string> {
  request.setEncoding("utf8");
  let body = "";
  for await (const piece of request) {
    body += piece;
    if (body.length > TOO_LONG) throw new Error("Too long");
  }
  return body;
}

/** Shows the candidate lines and keeps the author's choices, in private/lines. Answers this computer only. */
export function pickServer(root: string): Server {
  const folder = join(root, "private", "lines");
  const picksFile = join(folder, "picks.json");
  const content = load(root);
  const lines = JSON.parse(readFileSync(join(folder, "candidates.json"), "utf8")) as Candidate[];
  const problems = check({ ...content, stories: [], lines: lines.map((line) => ({ ...line, day: "01-01" })) }).filter(
    (problem) => !problem.endsWith("has two lines"),
  );
  if (problems.length) throw new Error(problems.join("\n"));
  let picks: Picks = existsSync(picksFile) ? (JSON.parse(readFileSync(picksFile, "utf8")) as Picks) : NO_PICKS;

  const year = () => ({
    masters: content.masters.map(({ id, name, picture }) => ({ id, name, alt: picture.alt, share: SHARES[id] })),
    lines: lines.map((line) => ({ ...line, caption: captionOf({ ...line, day: "" }, content.sources[line.source]!.title) })),
    picks,
  });
  const keep = (change: Parameters<typeof withPick>[1]) => {
    const changed = withPick(picks, change, lines);
    writeFileSync(`${picksFile}.new`, `${JSON.stringify(changed, null, 1)}\n`);
    renameSync(`${picksFile}.new`, picksFile);
    picks = changed;
  };

  const server = createServer(async (request, response) => {
    const send = (status: number, type: string, body: string | Buffer) =>
      response.writeHead(status, { "content-type": type }).end(body);
    const sendFile = (type: string, path: string) =>
      existsSync(path) ? send(200, type, readFileSync(path)) : send(404, "text/plain", "Nothing here");
    const { port } = server.address() as AddressInfo;
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(request.headers.host ?? "")) {
      return send(403, "text/plain", "Only from this computer");
    }

    const path = request.url ?? "/";
    if (request.method === "POST" && path === "/pick") {
      if (request.headers["content-type"] !== "application/json") return send(415, "text/plain", "JSON only");
      try {
        const change = JSON.parse(await bodyOf(request));
        keep(change);
        return send(200, "text/plain", "Saved");
      } catch (error) {
        return send(400, "text/plain", error instanceof Error ? error.message : "Not saved");
      }
    }
    if (path === "/") return sendFile("text/html; charset=utf-8", join(import.meta.dirname, "page.html"));
    if (path === "/year.json") return send(200, "application/json", JSON.stringify(year()));
    if (path === "/eczar.woff2") return sendFile("font/woff2", font);
    const master = content.masters.find(({ id }) => path === `/${id}.jpg`);
    return sendFile("image/jpeg", join(root, "private", "photos", master?.picture.file ?? "none"));
  });
  return server;
}
