import type { Chapter } from "@yogananda/core";
import { check, type Content } from "./check.ts";
import { chaptersOf, findRoot, load } from "./load.ts";

export { SURENESS } from "./check.ts";
export { findRoot } from "./load.ts";
export type { Content, Face, Master, Picture, Saint, Sign, Source, Story } from "./check.ts";

/** The site's content, refused outright if any line fails its checks. */
export function loadContent(): Content {
  const content = load(findRoot(process.cwd()));
  const problems = check(content);
  if (problems.length) throw new Error(`The content has problems:\n${problems.join("\n")}`);
  return content;
}

/** All of the book that can be read on the site. */
export const loadBook = (): Chapter[] => chaptersOf(findRoot(process.cwd()), "aoay-1946");
