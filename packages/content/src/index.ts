import { check, type Content } from "./check.ts";
import { findRoot, load } from "./load.ts";

export { SURENESS } from "./check.ts";
export { findRoot } from "./load.ts";
export type { Content, Master, Source, Story } from "./check.ts";

/** The site's content, refused outright if any line fails its checks. */
export function loadContent(): Content {
  const content = load(findRoot(process.cwd()));
  const problems = check(content);
  if (problems.length) throw new Error(`The content has problems:\n${problems.join("\n")}`);
  return content;
}
