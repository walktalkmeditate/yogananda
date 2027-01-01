import { check } from "./check.ts";
import { findRoot, load } from "./load.ts";

const release = process.argv.includes("--release");
const content = load(findRoot(process.cwd()));
const problems = check(content, { release });
for (const problem of problems) console.error(problem);
console.log(`${content.lines.length} of 366 lines, ${problems.length} problems`);
process.exitCode = problems.length ? 1 : 0;
