import { copyFile, cp, glob, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { goesAlong, withPhone } from "./goes-along.ts";

/* Puts the site into the apps as it was last built: `npm run build` in apps/web. */
const at = (path: string): string => fileURLToPath(new URL(path, import.meta.url));
const [built, www] = [at("../web/dist/"), at("./www/")];

await rm(www, { recursive: true, force: true });
await mkdir(www);
await cp(built, www, { recursive: true, filter: (from) => goesAlong(relative(built, from)) });
/* Android finds a sound only among its own, and an iPhone here. */
await cp(at("./lamp/"), join(www, "lamp"), { recursive: true });
for (const own of ["phone.js", "android/app/src/main/res/raw/line.wav"]) await copyFile(at(`./${own}`), join(www, basename(own)));
for await (const page of glob("**/*.html", { cwd: www })) await writeFile(join(www, page), withPhone(await readFile(join(www, page), "utf8")));
