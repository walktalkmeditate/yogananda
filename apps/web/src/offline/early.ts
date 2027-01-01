import type { AstroIntegration } from "astro";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { PLACES } from "@yogananda/core";
import { LAND_OF } from "../lands/of.ts";

const IMPORTED = /\b(?:from|import)\s*["']\.\/([^"']+\.js)["']/g;
const SCRIPT = /<script type="module" src="\/_astro\/([^"]+)"/g;

/** These scripts, and whatever they import, and so on. What they may fetch later isn't among it. */
export function importsOf(scripts: string[], files: ReadonlyMap<string, string>, found: string[] = []): string[] {
  for (const name of scripts) {
    if (found.includes(name) || !files.has(name)) continue;
    found.push(name);
    importsOf([...files.get(name)!.matchAll(IMPORTED)].map(([, one]) => one!), files, found);
  }
  return found;
}

/** A page that asks for all of its scripts as soon as it is read, and for those of its land. Otherwise each is only found once the one before it has come. */
export function withEarly(page: string, land: string, files: ReadonlyMap<string, string>): string {
  const scripts = [...page.matchAll(SCRIPT)].map(([, name]) => name!);
  const ofLand = [...files.keys()].filter((name) => name.startsWith(`${land}.`));
  const links = importsOf([...scripts, ...ofLand], files).map((name) => `<link rel="modulepreload" href="/_astro/${name}">`);
  const first = page.indexOf('<link rel="preload"');
  const at = first < 0 ? page.indexOf("</head>") : first;
  return page.slice(0, at) + links.join("") + page.slice(at);
}

/** Once the site is built, and its files have their names. */
export function early(): AstroIntegration {
  return {
    name: "early",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const names = (await readdir(new URL("./_astro/", dir))).filter((name) => name.endsWith(".js"));
        const files = new Map(await Promise.all(names.map(async (name) => [name, await readFile(new URL(`./_astro/${name}`, dir), "utf8")] as const)));
        for (const place of PLACES) {
          const page = new URL(place === "altar" ? "./index.html" : `./${place}/index.html`, dir);
          await writeFile(page, withEarly(await readFile(page, "utf8"), LAND_OF[place]!, files));
        }
      },
    },
  };
}
