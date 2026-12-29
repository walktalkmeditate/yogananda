import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { Line } from "@yogananda/core";
import { parse } from "yaml";
import type { Content } from "./check.ts";

interface Book {
  chapters: { blocks: { id: string; note?: string | null; units: { id: string; text: string }[] }[] }[];
}

/** The repo's root, from any folder inside it. */
export function findRoot(from: string): string {
  if (existsSync(join(from, "content", "masters.yaml"))) return from;
  if (dirname(from) === from) throw new Error("No content/masters.yaml in this folder or any above it");
  return findRoot(dirname(from));
}

const readYaml = <T>(path: string): T => parse(readFileSync(path, "utf8")) as T;

function sentencesOf(root: string, source: string): Record<string, string> {
  const path = join(root, "private", "book", `${source}.json`);
  if (!existsSync(path)) {
    throw new Error(`${path} is missing, so quotes can't be checked. Run "npm run book" first.`);
  }
  const book = JSON.parse(readFileSync(path, "utf8")) as Book;
  const blocks = book.chapters.flatMap((chapter) => chapter.blocks);
  return Object.fromEntries([
    ...blocks.flatMap((block) => block.units.map((unit) => [unit.id, unit.text])),
    ...blocks.filter((block) => block.note).map((block) => [`${block.id}.note`, block.note]),
  ]);
}

export function load(root: string): Content {
  const content = join(root, "content");
  const sources = readYaml<Content["sources"]>(join(content, "sources.yaml"));
  const lines = readdirSync(join(content, "lines"))
    .filter((file) => file.endsWith(".yaml"))
    .flatMap((file) =>
      readYaml<Omit<Line, "master">[]>(join(content, "lines", file)).map((line) => ({
        ...line,
        master: basename(file, ".yaml"),
      })),
    );
  return {
    masters: readYaml(join(content, "masters.yaml")),
    sources,
    sentences: Object.fromEntries(Object.keys(sources).map((id) => [id, sentencesOf(root, id)])),
    lines,
    stories: readYaml(join(content, "stories.yaml")),
  };
}
