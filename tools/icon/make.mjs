/**
 * The icon in every form that a phone, a tab or a store asks for, all from icon.html.
 *
 *   CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tools/icon/make.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const sharp = createRequire(join(root, "apps/web/"))("sharp");
const brand = (name) => join(root, "brand/icon", name);

async function drawn(asked, size = 1024) {
  const at = mkdtempSync(join(tmpdir(), "icon-"));
  const page = `${pathToFileURL(join(root, "tools/icon/icon.html"))}?${new URLSearchParams({ size, ...asked })}`;
  execFileSync(process.env.CHROME, ["--headless=new", "--hide-scrollbars", "--force-device-scale-factor=1", "--default-background-color=00000000", `--window-size=${size},${size}`, "--virtual-time-budget=2000", `--user-data-dir=${join(at, "chrome")}`, `--screenshot=${join(at, "shot.png")}`, page], { stdio: "ignore" });
  return sharp(join(at, "shot.png"));
}

/* Android shows the middle 72 of 108 parts, and never cuts into the middle 66. */
const [ANDROID, IN_ANDROID] = [432, 0.62];
const save = async (picture, name) => {
  const { width, size } = await picture.png({ compressionLevel: 9 }).toFile(brand(name));
  console.log(name, width, `${size >> 10} KB`);
};
await save((await drawn({})).removeAlpha(), "icon.png");
await save((await drawn({})).removeAlpha().greyscale(), "icon-tinted.png");
await save(await drawn({ layer: "front" }), "layer-flame.png");
await save((await drawn({ layer: "back" })).removeAlpha(), "layer-room.png");
await save((await drawn({ layer: "front", scale: IN_ANDROID })).resize(ANDROID), "android-foreground.png");
await save((await drawn({ layer: "back", scale: IN_ANDROID })).removeAlpha().resize(ANDROID), "android-background.png");

/* The same flame in one color, for themes that choose their own. The eye is cut out of it, and the star stands in the gap. */
const FLAME = "M54 14.6c.4 15.900 17.500 19.200 17.500 38.600 0 11.300-7.600 19.700-17.500 19.700s-17.500-8.400-17.500-19.700c0-19.400 17.100-22.700 17.500-38.600Z";
const star = (x, y, out) => Array.from({ length: 10 }, (_, i) => { const [turn, far] = [(i * Math.PI) / 5, i % 2 ? out * 0.42 : out]; return `${i ? "L" : "M"}${(x + far * Math.sin(turn)).toFixed(2)} ${(y - far * Math.cos(turn)).toFixed(2)}`; }).join("") + "Z";
writeFileSync(brand("icon-one-color.svg"), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108"><g transform="translate(0 10.250)"><path fill-rule="evenodd" d="${FLAME}M54 43.300a11.300 11.300 0 1 0 0 22.600a11.300 11.300 0 1 0 0-22.600Z"/><path d="${star(54, 54.9, 7.4)}"/></g></svg>\n`);
