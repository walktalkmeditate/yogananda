import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findRoot, load } from "../src/load.ts";

function folder(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "content-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(join(root, path, ".."), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
const files = {
  "content/masters.yaml": "- id: a\n  name: A\n",
  "content/sources.yaml": "book-1900:\n  title: Book\n",
  "content/lines/a.yaml": '- day: "01-01"\n  kind: quote\n  text: Hi.\n  source: book-1900\n  at: [s1]\n',
  "content/stories.yaml": "[]\n",
  "content/saints.yaml": "[]\n",
  "content/pictures.yaml": "[]\n",
  "content/chants.yaml": "[]\n",
  "content/faces.yaml": "[]\n",
  "content/journey.yaml": "places: []\nway: {}\n",
  "content/signs.yaml": "- id: kites\n  name: Kites\n- id: owl\n  name: Owl\n",
  "content/signs/kites.svg": "<svg/>\n",
  "private/book/book-1900.json": JSON.stringify({ chapters: [{ blocks: [{ units: [{ id: "s1", text: "Hi." }] }] }] }),
};

describe("load", () => {
  it("names each line's master after its file", () => {
    expect(load(folder(files)).lines[0]?.master).toBe("a");
  });
  it("adds the lines kept private while their source is under review", () => {
    const waiting = { ...files, "private/lines/a.yaml": '- day: "01-02"\n  kind: quote\n  text: Hi.\n  source: book-1900\n  at: [s1]\n', "private/lines/picks.json": "{}" };
    expect(load(folder(waiting)).lines.map((line) => line.day)).toEqual(["01-01", "01-02"]);
  });
  it("finds a source's sentences by their ids", () => {
    expect(load(folder(files)).sentences["book-1900"]).toEqual({ s1: "Hi." });
  });
  it("finds a footnote by its paragraph's id, after the book's own sentences", () => {
    const blocks = [{ id: "b1", note: "1: A note.", units: [{ id: "s1", text: "Hi." }] }, { id: "b2", units: [{ id: "s2", text: "Ho." }] }];
    const noted = { ...files, "private/book/book-1900.json": JSON.stringify({ chapters: [{ blocks }] }) };
    expect(Object.entries(load(folder(noted)).sentences["book-1900"]!)).toEqual([["s1", "Hi."], ["s2", "Ho."], ["b1.note", "1: A note."]]);
  });
  it("gives each sign its drawing, or none", () => {
    expect(load(folder(files)).signs.map(({ id, drawing }) => [id, drawing])).toEqual([["kites", "<svg/>"], ["owl", ""]]);
  });
  it("finds the scenes of a chapter by its number", () => {
    const seen = { ...files, "content/scenes/ch34.yaml": "- { from: b1.u1, place: dark }\n" };
    expect(load(folder(seen)).scenes).toEqual({ 34: [{ from: "b1.u1", place: "dark" }] });
  });
  it("says how to build the book when it's missing", () => {
    const { "private/book/book-1900.json": _, ...rest } = files;
    expect(() => load(folder(rest))).toThrow(/npm run book/);
  });
});

describe("findRoot", () => {
  it("finds the repo from a folder inside it", () => {
    const root = folder(files);
    expect(findRoot(join(root, "private", "book"))).toBe(root);
  });
});
