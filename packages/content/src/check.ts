import { allDays, type Line } from "@yogananda/core";

export interface Master {
  id: string;
  name: string;
  place: string;
  picture: { file: string; from: string; alt: string };
}

export interface Source {
  title: string;
  author: string;
  edition: string;
  year: number;
  basis: "public-domain" | "permission" | "under-review";
  why: string;
}

export interface Content {
  masters: Master[];
  sources: Record<string, Source>;
  /** The text of each source, by sentence id. */
  sentences: Record<string, Record<string, string>>;
  lines: Line[];
}

const BASES: string[] = ["public-domain", "permission", "under-review"] satisfies Source["basis"][];

const plain = (text: string): string => text.replaceAll("*", "").replace(/\s+/g, " ").trim();

/** The end of a quote may close with a period where the source runs on. */
const withoutLastStop = (text: string): string => text.replace(/[.,;]$/, "");

function contains(source: string, quote: string): boolean {
  const escaped = quote.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "u").test(source);
}

function inOrder(ids: string[], sentences: Record<string, string>): boolean {
  const order = Object.keys(sentences);
  const start = order.indexOf(ids[0]!);
  return ids.every((id, i) => order[start + i] === id);
}

function checkSource(id: string, source: Source): string[] {
  const problems: string[] = [];
  if (!BASES.includes(source.basis)) problems.push(`Source ${id}: unknown basis "${source.basis}"`);
  if (!source.why) problems.push(`Source ${id}: say why we may use it`);
  return problems;
}

function checkLine(line: Line, content: Content): string[] {
  const name = `${line.day} (${line.master})`;
  if (!allDays().includes(line.day)) return [`${name}: ${line.day} is not a date`];
  if (!content.masters.some((master) => master.id === line.master)) {
    return [`${name}: no master called ${line.master}`];
  }
  if (!content.sources[line.source]) return [`${name}: no source called ${line.source}`];
  if (!withoutLastStop(plain(line.text ?? ""))) return [`${name}: this line has no words`];
  if (!line.at?.length) return [`${name}: say where it comes from`];

  const sentences = content.sentences[line.source] ?? {};
  const missing = line.at.filter((id) => sentences[id] === undefined);
  if (missing.length) return [`${name}: no sentence ${missing.join(", ")} in ${line.source}`];

  if (line.kind === "reflection") {
    return /[“”"]/.test(line.text) ? [`${name}: a reflection can't wear quotation marks`] : [];
  }
  if (line.kind !== "quote") return [`${name}: a line is a quote or a reflection`];
  if (!inOrder(line.at, sentences)) return [`${name}: ${line.at.join(", ")} don't follow each other in the book`];
  const source = plain(line.at.map((id) => sentences[id]).join(" "));
  return contains(source, withoutLastStop(plain(line.text)))
    ? []
    : [`${name}: these words are not in ${line.at.join(", ")}: ${line.text}`];
}

function checkRelease(content: Content): string[] {
  const taken = new Set(content.lines.map((line) => line.day));
  const missing = allDays().filter((day) => !taken.has(day));
  const used = new Set(content.lines.map((line) => line.source));
  const waiting = [...used].filter((id) => content.sources[id]?.basis === "under-review");
  return [
    ...(missing.length ? [`${missing.length} dates have no line: ${missing.slice(0, 5).join(", ")}`] : []),
    ...waiting.map((id) => `Source ${id} is still under review`),
  ];
}

export function check(content: Content, options: { release?: boolean } = {}): string[] {
  const days = content.lines.map((line) => line.day);
  const doubled = [...new Set(days.filter((day, i) => days.indexOf(day) !== i))];
  return [
    ...Object.entries(content.sources).flatMap(([id, source]) => checkSource(id, source)),
    ...content.lines.flatMap((line) => checkLine(line, content)),
    ...doubled.map((day) => `${day} has two lines`),
    ...(options.release ? checkRelease(content) : []),
  ];
}
