import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { findRoot } from "@yogananda/content";
import { asSpoken, dayName } from "@yogananda/core";
import satori from "satori";
import sharp, { type OutputInfo } from "sharp";
import type { Spoken } from "../line/spoken.ts";
import { textSizeFor } from "./fit.ts";

const [WIDE, HIGH] = [1200, 630];
/** Where words stand beside a picture, which `tools/cards` photographs on the left. */
const BESIDE = { left: 462, top: 48, width: 680, height: 372 };
const [INK, QUIET, FLAME] = ["#fbf3e4", "#dcd0bd", "#ffc065"];

const font = (weight: number) => readFileSync(createRequire(import.meta.url).resolve(`@fontsource/eczar/files/eczar-latin-${weight}-normal.woff2`));
const fonts = ([400, 500] as const).map((weight) => ({ name: "Eczar", weight, style: "normal" as const, data: font(weight) }));

const root = findRoot(process.cwd());
const flame = `data:image/svg+xml;base64,${readFileSync(join(root, "apps/web/public/favicon.svg")).toString("base64")}`;

/** How dark it is behind words, from where on, out of 1. */
interface Shade {
  from: number;
  dark: number;
}

/** A picture as plain points, which is quicker to put words on than any file. */
type Points = { data: Buffer; info: OutputInfo };
const scenes = new Map<string, Promise<Points>>();

/** A place as it was photographed, darker toward the right for words. Each is only made once. */
function sceneOf(place: string, shade?: Shade): Promise<Points> {
  const name = `${place} ${shade?.from} ${shade?.dark}`;
  const veil = shade && `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE}" height="${HIGH}"><defs><linearGradient id="v">${[[0, 0], [0.07, 0.16], [0.14, 0.52], [0.21, 0.85], [0.3, 1]].map(([on, dark]) => `<stop offset="${shade.from + on!}" stop-color="#0d0705" stop-opacity="${shade.dark * dark!}"/>`).join("")}</linearGradient></defs><rect width="${WIDE}" height="${HIGH}" fill="url(#v)"/></svg>`;
  const made = scenes.get(name) ?? sharp(join(root, `private/cards/${place}.webp`)).composite(veil ? [{ input: Buffer.from(veil) }] : []).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  scenes.set(name, made);
  return made;
}

const box = (style: Record<string, unknown>, ...children: unknown[]) => ({ type: "div", props: { style: { display: "flex", ...style }, children } });

/** Whose site it is, in the corner, on the same dark label the altars speak on. */
const mark = () =>
  box(
    { position: "absolute", right: 34, bottom: 30, alignItems: "center", padding: "7px 18px 3px 12px", background: "rgba(20, 14, 10, 0.86)", borderRadius: 10, fontSize: 25, color: INK },
    { type: "img", props: { src: flame, width: 30, height: 30, style: { marginRight: 9, marginBottom: 5 } } },
    "yogananda.app",
  );

async function withWords({ data, info }: Points, ...words: unknown[]): Promise<Uint8Array<ArrayBuffer>> {
  const page = box({ position: "relative", width: WIDE, height: HIGH, fontFamily: "Eczar", color: INK }, ...words, mark());
  const text = await satori(page as Parameters<typeof satori>[0], { width: WIDE, height: HIGH, fonts });
  return new Uint8Array(await sharp(data, { raw: { width: info.width, height: info.height, channels: info.channels } }).composite([{ input: Buffer.from(text) }]).jpeg({ quality: 84 }).toBuffer());
}

const SHADOW = "0 2px 3px rgba(0, 0, 0, 0.75), 0 0 26px rgba(0, 0, 0, 0.8)";

/** A page about one thing: its name, large, and a few words under it. */
export async function namedCard(place: string, name: string, under: string, over?: string): Promise<Uint8Array<ArrayBuffer>> {
  return withWords(
    await sceneOf(place, { from: 0.27, dark: 0.52 }),
    box(
      { position: "absolute", left: BESIDE.left, top: BESIDE.top, width: BESIDE.width, height: BESIDE.height, flexDirection: "column", justifyContent: "center", textShadow: SHADOW },
      ...(over ? [box({ fontSize: 30, fontWeight: 500, color: FLAME, marginBottom: 6 }, over)] : []),
      box({ fontSize: Math.min(76, textSizeFor(name, { width: BESIDE.width, height: 230 }) * 1.27), fontWeight: 500, lineHeight: 1.08, textWrap: "balance" }, name),
      box({ fontSize: 31, lineHeight: 1.3, color: QUIET, marginTop: 14, textWrap: "balance" }, under),
    ),
  );
}

/** The year: words over its rows of lamps. */
export async function yearCard(name: string, under: string): Promise<Uint8Array<ArrayBuffer>> {
  return withWords(
    await sceneOf("year"),
    box(
      { position: "absolute", left: 0, top: 54, width: WIDE, flexDirection: "column", alignItems: "center" },
      box({ fontSize: 58, fontWeight: 500, lineHeight: 1.1 }, name),
      box({ fontSize: 30, color: QUIET, marginTop: 8 }, under),
    ),
  );
}

/** The map: its words lie on the sea, as they do there. */
export async function mapCard(name: string, under: string, over: string): Promise<Uint8Array<ArrayBuffer>> {
  return withWords(
    await sceneOf("map"),
    box(
      { position: "absolute", left: 610, top: 262, width: 560, flexDirection: "column", textShadow: SHADOW },
      box({ fontSize: 28, fontWeight: 500, color: FLAME, marginBottom: 4 }, over),
      box({ fontSize: 60, fontWeight: 500, lineHeight: 1.08, textWrap: "balance" }, name),
      box({ fontSize: 28, lineHeight: 1.3, color: QUIET, marginTop: 12, textWrap: "balance" }, under),
    ),
  );
}

/** The altar of five needs no words. */
export const altarCard = async (): Promise<Uint8Array<ArrayBuffer>> => withWords(await sceneOf("altar"));

/** A day's line, beside whoever said it. */
export async function dayCard(line: Spoken): Promise<Uint8Array<ArrayBuffer>> {
  const said = asSpoken(line);
  return withWords(
    await sceneOf(line.master, { from: 0.26, dark: 0.8 }),
    box(
      { position: "absolute", left: BESIDE.left, top: BESIDE.top, width: BESIDE.width, height: BESIDE.height, alignItems: "center" },
      box({ fontSize: textSizeFor(said, BESIDE), lineHeight: 1.26, whiteSpace: "pre-wrap", textWrap: "balance" }, said),
    ),
    box({ position: "absolute", left: BESIDE.left, top: BESIDE.top + BESIDE.height + 26, flexDirection: "column", fontSize: 28 }, box({ fontWeight: 500, color: FLAME }, line.who), box({ color: QUIET }, dayName(line.day))),
  );
}
