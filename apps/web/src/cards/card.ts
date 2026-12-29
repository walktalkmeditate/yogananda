import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { findRoot } from "@yogananda/content";
import { asSpoken, dayName } from "@yogananda/core";
import satori from "satori";
import sharp from "sharp";
import type { Spoken } from "../line/spoken.ts";
import { textSizeFor } from "./fit.ts";

const [WIDE, HIGH] = [1200, 630];
const LEDGE = 500;
const PICTURE = { left: 96, width: 300 };
const WORDS = { left: 520, top: 44, width: 610, height: LEDGE - 70 };
const RAYS = 72;

const font = (weight: number) => readFileSync(createRequire(import.meta.url).resolve(`@fontsource/eczar/files/eczar-latin-${weight}-normal.woff2`));
const fonts = ([400, 500] as const).map((weight) => ({ name: "Eczar", weight, style: "normal" as const, data: font(weight) }));

interface Shrine {
  left: number;
  width: number;
  /** The photograph, as base64. */
  photo: string;
}

/** Tall enough for pictures 11 wide and 14 tall, standing on the ledge. */
const tall = (width: number) => (width * 14) / 11;

/** A round arch around the picture, and the pointed one its frame makes around that. */
function shrine({ left, width, photo }: Shrine, id: string): string {
  const [height, round, middle] = [tall(width), width / 2, left + width / 2];
  const [top, unit] = [LEDGE - height, width / 300];
  const arch = `M${left} ${LEDGE}V${top + round}A${round} ${round} 0 0 1 ${left + width} ${top + round}V${LEDGE}Z`;
  const frame = (wide: number, high: number) => {
    const [out, point] = [wide * unit, high * unit];
    const [l, r, shoulder, bend] = [left - out, left + width + out, top + 20 * unit, 74 * unit];
    return `M${l} ${LEDGE}V${top + round}C${l} ${shoulder} ${middle - bend} ${top - out} ${middle} ${top - out - point}C${middle + bend} ${top - out} ${r} ${shoulder} ${r} ${top + round}V${LEDGE}Z`;
  };
  const line = `fill="none" stroke="#1a0f08" stroke-width="${3 * unit}"`;
  return `<clipPath id="${id}"><path d="${arch}"/></clipPath>
<path d="${frame(34, 34)}" fill="url(#wood)"/><path d="${frame(24, 28)}" ${line}/><path d="${frame(12, 18)}" ${line}/>
<image href="data:image/jpeg;base64,${photo}" x="${left}" y="${top}" width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`;
}

function rays(x: number, y: number): string {
  const at = (turn: number) => `${(x + Math.cos(turn) * WIDE).toFixed(1)} ${(y + Math.sin(turn) * WIDE).toFixed(1)}`;
  return Array.from({ length: RAYS }, (_, i) => {
    const [turn, half] = [(i / RAYS) * 2 * Math.PI, (i % 3 ? 0.0022 : 0.0052) * Math.PI];
    return `<path d="M${x} ${y}L${at(turn - half)}L${at(turn + half)}Z" fill="url(#ray)"/>`;
  }).join("");
}

const lamp = (x: number, size: number) => `<g transform="translate(${x} ${LEDGE}) scale(${size})">
<circle cy="-52" r="120" fill="url(#glow)"/><path d="M0 -108c5 26 15 38 15 56a15 17 0 0 1 -30 0c0 -18 10 -30 15 -56z" fill="url(#flame)"/>
<path d="M-34 -32h68c-3 20 -14 30 -34 30s-31 -10 -34 -30z" fill="#4a2a13"/><ellipse cy="-32" rx="34" ry="5" fill="#8a4f20"/></g>`;

const petals = Array.from({ length: 31 }, (_, i) => `<path d="M${i * 40 - 10} ${LEDGE + 20}q2 34 20 38q18 -4 20 -38z" fill="url(#petal)" stroke="#120b06" stroke-width="2"/>`).join("");

/** Pictures on the ledge with the light behind them, and lamps. */
const scene = (shrines: Shrine[], lightAt: [x: number, y: number], lamps: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDE}" height="${HIGH}">
<defs>
  <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#0f0f0f"/><stop offset=".55" stop-color="#2b2a29"/><stop offset="1" stop-color="#191817"/></linearGradient>
  <radialGradient id="ray" gradientUnits="userSpaceOnUse" cx="${lightAt[0]}" cy="${lightAt[1]}" r="520"><stop offset=".3" stop-color="#f2a24a" stop-opacity=".6"/><stop offset=".55" stop-color="#f2a24a" stop-opacity=".14"/><stop offset="1" stop-color="#f2a24a" stop-opacity="0"/></radialGradient>
  <linearGradient id="wood" x2="0" y2="1"><stop stop-color="#3a2415"/><stop offset=".5" stop-color="#7a451c"/><stop offset="1" stop-color="#b0672a"/></linearGradient>
  <linearGradient id="stone" x2="1" y2="0"><stop stop-color="#7d4a24"/><stop offset=".4" stop-color="#b56a2c"/><stop offset="1" stop-color="#2c1b11"/></linearGradient>
  <linearGradient id="petal" x2="0" y2="1"><stop stop-color="#5c3417"/><stop offset="1" stop-color="#1c110a"/></linearGradient>
  <linearGradient id="fade" x2="1" y2="0"><stop offset=".3" stop-color="#120d09" stop-opacity="0"/><stop offset="1" stop-color="#120d09" stop-opacity=".85"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="#f2a24a" stop-opacity=".55"/><stop offset="1" stop-color="#f2a24a" stop-opacity="0"/></radialGradient>
  <linearGradient id="flame" x2="0" y2="1"><stop stop-color="#e8791c"/><stop offset=".45" stop-color="#ffc65c"/><stop offset=".8" stop-color="#fff3c4"/><stop offset="1" stop-color="#f2a24a"/></linearGradient>
</defs>
<rect width="${WIDE}" height="${HIGH}" fill="url(#dusk)"/>
${rays(...lightAt)}
${shrines.map((one, i) => shrine(one, `arch${i}`)).join("")}
<rect y="${LEDGE}" width="${WIDE}" height="${HIGH - LEDGE}" fill="#120d09"/>
<rect y="${LEDGE}" width="${WIDE}" height="20" fill="url(#stone)"/>
${petals}
<rect y="${LEDGE + 20}" width="${WIDE}" height="40" fill="url(#fade)"/>
${lamps}
</svg>`;

const photoOf = async (file: string, width: number): Promise<string> =>
  (await sharp(join(findRoot(process.cwd()), "private", "photos", file)).resize(width * 2, Math.round(tall(width) * 2), { fit: "cover" }).jpeg({ quality: 90 }).toBuffer()).toString("base64");

const drawn = (svg: string): Promise<Buffer> => sharp(Buffer.from(svg)).png().toBuffer();

const scenes = new Map<string, Promise<Buffer>>();

/** The altar behind the words, drawn once for each master. */
function sceneOf(picture: string): Promise<Buffer> {
  const { left, width } = PICTURE;
  const made =
    scenes.get(picture) ??
    photoOf(picture, width).then((photo) => drawn(scene([{ left, width, photo }], [left + width / 2, LEDGE - tall(width) + width / 2], lamp(466, 1))));
  scenes.set(picture, made);
  return made;
}

const box = (style: Record<string, unknown>, ...children: unknown[]) => ({ type: "div", props: { style: { display: "flex", ...style }, children } });

/** The picture a day shows when it's shared: 1200 by 630, as most sites expect. */
export async function cardOf(line: Spoken, picture: string): Promise<Uint8Array<ArrayBuffer>> {
  const said = asSpoken(line);
  const words = box(
    { position: "relative", width: WIDE, height: HIGH, fontFamily: "Eczar", color: "#ece9e2" },
    box(
      { position: "absolute", left: WORDS.left, top: WORDS.top, width: WORDS.width, height: WORDS.height, alignItems: "center" },
      box({ fontSize: textSizeFor(said, WORDS), lineHeight: 1.26, whiteSpace: "pre-wrap", textWrap: "balance" }, said),
    ),
    box(
      { position: "absolute", left: 96, right: 70, top: LEDGE + 70, justifyContent: "space-between", alignItems: "baseline", fontSize: 28 },
      box({ fontWeight: 500, color: "#f2a24a" }, line.who),
      box({ color: "#c9c5bc" }, `${dayName(line.day)}, yogananda.app`),
    ),
  );
  return withWords(await sceneOf(picture), words);
}

/** The home page's card: all five on one altar, in the order they stand. */
export async function altarCard(pictures: string[]): Promise<Uint8Array<ArrayBuffer>> {
  const widths = pictures.map((_, i) => (i === 2 ? 210 : 168));
  const gap = 58;
  const lefts = widths.map((_, i) => (WIDE - widths.reduce((sum, one) => sum + one + gap, -gap)) / 2 + widths.slice(0, i).reduce((sum, one) => sum + one + gap, 0));
  const shrines = await Promise.all(pictures.map(async (file, i) => ({ left: lefts[i]!, width: widths[i]!, photo: await photoOf(file, widths[i]!) })));
  const lamps = lefts.slice(1).map((left) => lamp(left - gap / 2, 0.42)).join("");
  const words = box(
    { position: "relative", width: WIDE, height: HIGH, fontFamily: "Eczar", flexDirection: "column", alignItems: "center" },
    box({ position: "absolute", top: 76, fontSize: 52, color: "#ece9e2" }, "A line for every day of the year"),
    box({ position: "absolute", top: LEDGE + 70, fontSize: 28, color: "#c9c5bc" }, "yogananda.app"),
  );
  return withWords(await drawn(scene(shrines, [WIDE / 2, 330], lamps)), words);
}

async function withWords(behind: Buffer, words: unknown): Promise<Uint8Array<ArrayBuffer>> {
  const text = await satori(words as Parameters<typeof satori>[0], { width: WIDE, height: HIGH, fonts });
  return new Uint8Array(await sharp(behind).composite([{ input: Buffer.from(text) }]).jpeg({ quality: 84 }).toBuffer());
}
