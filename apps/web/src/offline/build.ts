import { PLACES, RINGS } from "@yogananda/core";
import type { AstroIntegration } from "astro";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { SIDEWAYS } from "../altar/sideways.ts";
import { BELL } from "../sound/bell.ts";
import { bellAt } from "../sound/bells.ts";
import { whatTheyNeed } from "./needs.ts";

const ALTARS = [...PLACES.map((place) => (place === "altar" ? "/" : `/${place}/`)), SIDEWAYS];
/** What opens with no signal after one visit to the altar. */
const PAGES = [...ALTARS, "/book/", "/mala/", "/saved/", "/sky/", "/year/", "/about/", "/no-signal/"];
/** What those pages ask for that isn't one of the built files. */
const ASKED_FOR = ["/signs.json", "/favicon.svg", BELL, ...RINGS.map(bellAt)];
const IS_TEXT = /\.(?:css|js)$/;

/** Writes the service worker once the site is built, when the names of its files are known. */
export function offline(): AstroIntegration {
  return {
    name: "offline",
    hooks: {
      "astro:build:done": async ({ dir, logger }) => {
        const inside = (path: string) => new URL(`.${path}`, dir);
        const names = await readdir(inside("/_astro/"));
        const files = new Map(await Promise.all(names.map(async (name) => [name, IS_TEXT.test(name) ? await readFile(inside(`/_astro/${name}`), "utf8") : ""] as const)));
        const pages = await Promise.all(PAGES.map((path) => readFile(inside(`${path}index.html`), "utf8")));
        const askedFor = ASKED_FOR.filter((path) => existsSync(inside(path)));
        const asked = await Promise.all(askedFor.map((path) => readFile(inside(path), "utf8")));
        const needs = [...PAGES, ...askedFor, ...whatTheyNeed(pages, files).map((name) => `/_astro/${name}`)];
        /* A page is kept together with its headers, so they are part of what makes a version. */
        const headers = await readFile(inside("/_headers"), "utf8");
        const keeper = (await readFile(new URL("./keeper.js", import.meta.url), "utf8")).replace("export function", "function");
        const version = createHash("sha256").update([keeper, headers, ...needs, ...pages, ...asked].join("\n")).digest("hex").slice(0, 12);
        await writeFile(inside("/sw.js"), `${keeper}\nkeepTheAltar(self, ${JSON.stringify({ version, needs, atOnce: ALTARS })});\n`);
        logger.info(`${needs.length} files open with no signal`);
      },
    },
  };
}
