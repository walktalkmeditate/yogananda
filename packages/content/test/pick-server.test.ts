import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import { type AddressInfo, connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { pickServer } from "../src/pick/server.ts";

const line = (id: string) => ({ id, master: "a", kind: "quote", source: "book-1900", at: ["s1"], text: "Hi.", theme: "love", lit: true });
const files = {
  "content/masters.yaml": "- id: a\n  name: A\n  picture: { file: a.jpg, basis: public-domain, alt: A }\n",
  "content/sources.yaml": "book-1900:\n  title: Book\n  basis: public-domain\n  why: old\n",
  "content/lines/a.yaml": "[]\n",
  "content/stories.yaml": "[]\n",
  "content/saints.yaml": "[]\n",
  "content/pictures.yaml": "[]\n",
  "content/chants.yaml": "[]\n",
  "content/faces.yaml": "[]\n",
  "content/journey.yaml": "places: []\nway: {}\n",
  "content/signs.yaml": "[]\n",
  "private/book/book-1900.json": JSON.stringify({ chapters: [{ blocks: [{ id: "b1", units: [{ id: "s1", text: "Hi." }] }] }] }),
  "private/lines/candidates.json": JSON.stringify([line("one"), line("two")]),
};

let root: string;
let server: Server;
let port: number;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), "pick-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  server = pickServer(root);
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  port = (server.address() as AddressInfo).port;
});
afterEach(() => void server.close());

const saved = () => JSON.parse(readFileSync(join(root, "private", "lines", "picks.json"), "utf8"));
const pick = (change: object) =>
  fetch(`http://localhost:${port}/pick`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(change) });

/** A request whose body arrives in two pieces, with something happening in between. */
async function inTwo(change: object, cutAt: (body: Buffer) => number, between: () => Promise<unknown>): Promise<void> {
  const body = Buffer.from(JSON.stringify(change));
  const socket = connect(port, "127.0.0.1");
  const answered = new Promise((done) => socket.once("data", done));
  socket.write(`POST /pick HTTP/1.1\r\nHost: localhost:${port}\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n`);
  socket.write(body.subarray(0, cutAt(body)));
  await between();
  socket.write(body.subarray(cutAt(body)));
  await answered;
  socket.destroy();
}

describe("the picking server", () => {
  it("keeps both of two choices that arrive together", async () => {
    await inTwo({ id: "one", lit: false }, () => 5, () => pick({ id: "two", lit: false }));
    expect(saved()).toEqual({ one: { lit: false }, two: { lit: false } });
  });
  it("keeps a curly quote that arrives in two pieces", async () => {
    const soon = () => new Promise((done) => setTimeout(done, 20));
    await inTwo({ id: "one", note: "God’s" }, (body) => body.indexOf("’") + 1, soon);
    expect(saved().one.note).toBe("God’s");
  });
  it("stays up when a picture is missing", async () => {
    expect((await fetch(`http://localhost:${port}/a.jpg`)).status).toBe(404);
    expect((await pick({ id: "one", lit: false })).status).toBe(200);
  });
  it("refuses a page from another address", async () => {
    const answer = await new Promise<string>((done) => {
      const socket = connect(port, "127.0.0.1", () => socket.write("GET /year.json HTTP/1.1\r\nHost: elsewhere.example\r\n\r\n"));
      socket.once("data", (data) => (done(String(data)), socket.destroy()));
    });
    expect(answer).toMatch(/^HTTP\/1.1 403/);
  });
});
