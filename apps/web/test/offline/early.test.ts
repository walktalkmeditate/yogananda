import { expect, test } from "vitest";
import { importsOf, withEarly } from "../../src/offline/early.ts";

const files = new Map([
  ["run.1.js", 'import{a}from"./stage.2.js";import"./names.3.js";const b=()=>import("./country.4.js");'],
  ["stage.2.js", 'import{c}from"./window.5.js";export{a};'],
  ["window.5.js", "export const c=1;"],
  ["names.3.js", ""],
  ["country.4.js", 'import{c}from"./window.5.js";import{d}from"./mist.6.js";'],
  ["mist.6.js", ""],
]);

test("a script needs what it imports, and what those import, but not what it may fetch later", () => {
  expect(importsOf(["run.1.js"], files)).toEqual(["run.1.js", "stage.2.js", "window.5.js", "names.3.js"]);
});

test("a page asks for all of its scripts at once, before anything else, and for its land's", () => {
  const page = '<head><meta charset="utf-8"><link rel="preload" as="fetch" href="/_astro/x.webp"></head><script type="module" src="/_astro/run.1.js"></script>';
  const early = withEarly(page, "country", files);
  expect([...early.matchAll(/modulepreload" href="\/_astro\/([a-z]+)/g)].map(([, name]) => name)).toEqual(["run", "stage", "window", "names", "country", "mist"]);
  expect(early.indexOf("modulepreload")).toBeLessThan(early.indexOf('rel="preload"'));
});
