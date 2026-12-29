/** Makes content/signs/ from the drawings: node tools/signs/make.mjs */
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { svg } from "./kit.mjs";

const drawings = new URL("drawings/", import.meta.url);
const out = new URL("../../content/signs/", import.meta.url);
mkdirSync(out, { recursive: true });
let made = 0;
for (const file of readdirSync(drawings).sort()) {
  for (const [id, drawn] of Object.entries((await import(new URL(file, drawings))).default)) {
    writeFileSync(new URL(`${id}.svg`, out), `${svg(id, drawn)}\n`);
    made += 1;
  }
}
console.log(`${made} signs`);
