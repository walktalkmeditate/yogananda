import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { Chapter, Line, Scene, Stop, Way } from "@yogananda/core";
import { parse } from "yaml";
import type { Content, Sign } from "./check.ts";

/** The repo's root, from any folder inside it. */
export function findRoot(from: string): string {
  if (existsSync(join(from, "content", "masters.yaml"))) return from;
  if (dirname(from) === from) throw new Error("No content/masters.yaml in this folder or any above it");
  return findRoot(dirname(from));
}

const readYaml = <T>(path: string): T => parse(readFileSync(path, "utf8")) as T;

export function chaptersOf(root: string, source: string): Chapter[] {
  const path = join(root, "private", "book", `${source}.json`);
  if (!existsSync(path)) {
    throw new Error(`${path} is missing, so quotes can't be checked. Run "npm run book" first.`);
  }
  return (JSON.parse(readFileSync(path, "utf8")) as { chapters: Chapter[] }).chapters;
}

function sentencesOf(root: string, source: string): Record<string, string> {
  const blocks = chaptersOf(root, source).flatMap((chapter) => chapter.blocks);
  return Object.fromEntries([
    ...blocks.flatMap((block) => block.units.map((unit) => [unit.id, unit.text])),
    ...blocks.flatMap((block) => (block.note ? [[`${block.id}.note`, block.note]] : [])),
  ]);
}

/** The lines in a folder, one file for each master. */
function linesIn(folder: string): Line[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((file) => file.endsWith(".yaml"))
    .flatMap((file) => readYaml<Omit<Line, "master">[]>(join(folder, file)).map((line) => ({ ...line, master: basename(file, ".yaml") })));
}

/** The scenes of each chapter that has them, one file for each. */
function scenesIn(folder: string): Record<number, Scene[]> {
  if (!existsSync(folder)) return {};
  return Object.fromEntries(readdirSync(folder).flatMap((file) => {
    const chapter = /^ch(\d+)\.yaml$/.exec(file)?.[1];
    return chapter ? [[Number(chapter), readYaml<Scene[]>(join(folder, file))]] : [];
  }));
}

/** The places of the book, each with the chapters that come to it. */
function journeyIn(file: string): { journey: Stop[]; way: Way } {
  const { places, way } = readYaml<{ places: Omit<Stop, "chapters">[]; way: Way }>(file);
  const chaptersAt = (id: string): number[] => Object.entries(way).flatMap(([chapter, all]) => (all.includes(id) ? [Number(chapter)] : []));
  return { journey: places.map((place) => ({ ...place, chapters: chaptersAt(place.id) })), way };
}

function drawingOf(content: string, id: string): string {
  const path = join(content, "signs", `${id}.svg`);
  return existsSync(path) ? readFileSync(path, "utf8").trim() : "";
}

/** Everything the site says. Lines from a source still under review wait in private/lines, out of the public repo. */
export function load(root: string): Content {
  const content = join(root, "content");
  const sources = readYaml<Content["sources"]>(join(content, "sources.yaml"));
  return {
    masters: readYaml(join(content, "masters.yaml")),
    sources,
    sentences: Object.fromEntries(Object.keys(sources).map((id) => [id, sentencesOf(root, id)])),
    lines: [...linesIn(join(content, "lines")), ...linesIn(join(root, "private", "lines"))],
    stories: readYaml(join(content, "stories.yaml")),
    saints: readYaml(join(content, "saints.yaml")),
    pictures: readYaml(join(content, "pictures.yaml")),
    scenes: scenesIn(join(content, "scenes")),
    chants: readYaml(join(content, "chants.yaml")),
    faces: readYaml(join(content, "faces.yaml")),
    ...journeyIn(join(content, "journey.yaml")),
    signs: readYaml<Omit<Sign, "drawing">[]>(join(content, "signs.yaml")).map((sign) => ({ ...sign, drawing: drawingOf(content, sign.id) })),
  };
}
