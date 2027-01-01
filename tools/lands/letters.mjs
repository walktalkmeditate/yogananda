/**
 * The Sanskrit on two altars, as masks: white where there is ink. It is set in Eczar, in a browser, which knows how Devanagari joins.
 *
 *   CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tools/lands/letters.mjs
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const sharp = createRequire(join(root, "apps/web/"))("sharp");
const font = readFileSync(join(root, "node_modules/@fontsource-variable/eczar/files/eczar-devanagari-wght-normal.woff2")).toString("base64");

/** The verses of the Gita that chapter 26 of the Autobiography rests Kriya Yoga on: IV:29, V:27, V:28 and VI:46. */
const VERSES = [
  "अपाने जुह्वति प्राणं प्राणेऽपानं तथापरे ।",
  "प्राणापानगती रुद्ध्वा प्राणायामपरायणाः ॥ २९ ॥",
  "स्पर्शान्कृत्वा बहिर्बाह्यांश्चक्षुश्चैवान्तरे भ्रुवोः ।",
  "प्राणापानौ समौ कृत्वा नासाभ्यन्तरचारिणौ ॥ २७ ॥",
  "यतेन्द्रियमनोबुद्धिर्मुनिर्मोक्षपरायणः ।",
  "विगतेच्छाभयक्रोधो यः सदा मुक्त एव सः ॥ २८ ॥",
  "तपस्विभ्योऽधिको योगी ज्ञानिभ्योऽपि मतोऽधिकः ।",
  "कर्मिभ्यश्चाधिको योगी तस्माद्योगी भवार्जुन ॥ ४६ ॥",
];
/** The Sanskrit alphabet, consonants around vowels, for an amulet "covered with Sanskrit characters". */
const [OUTER, INNER] = ["क ख ग घ ङ च छ ज झ ञ ट ठ ड ढ ण त थ द ध न प फ ब भ म य र ल व श ष स ह", "अ आ इ ई उ ऊ ऋ ए ऐ ओ औ अं"].map((row) => row.split(" "));

const ring = (letters, far, size) => letters.map((letter, i) => `<b style="font-size:${size}px;transform:translate(-50%,-50%) rotate(${(360 * i) / letters.length}deg) translateY(-${far}px)">${letter}</b>`).join("");
const PAGES = {
  gita: { size: [1536, 576], body: `<main>${VERSES.map((verse) => `<p>${verse}</p>`).join("")}</main>`, style: "main{position:absolute;inset:22px 110px;display:flex;flex-direction:column;justify-content:space-between}p{margin:0;font-size:58px;line-height:65px;text-align:center;white-space:nowrap}" },
  amulet: { size: [1024, 1024], body: `${ring(OUTER, 392, 74)}${ring(INNER, 238, 92)}<b style="font-size:200px;transform:translate(-50%,-50%)">ॐ</b>`, style: "b{position:absolute;left:50%;top:50%;font-weight:600;line-height:1}" },
};

for (const [name, { size, body, style }] of Object.entries(PAGES)) {
  const at = mkdtempSync(join(tmpdir(), "letters-"));
  const [page, shot] = [join(at, "page.html"), join(at, "shot.png")];
  writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:E;src:url(data:font/woff2;base64,${font});font-weight:400 800}body{margin:0;background:#000;color:#fff;font-family:E;font-weight:500;width:${size[0]}px;height:${size[1]}px;position:relative;overflow:hidden}${style}</style>${body}`);
  execFileSync(process.env.CHROME, ["--headless=new", "--hide-scrollbars", "--force-device-scale-factor=1", `--window-size=${size.join()}`, "--virtual-time-budget=3000", `--screenshot=${shot}`, `file://${page}`], { stdio: "ignore" });
  const file = join(root, `apps/web/src/cloths/${name}.webp`);
  await sharp(shot).extract({ left: 0, top: 0, width: size[0], height: size[1] }).resize(size[0] / (name === "gita" ? 1.2 : 2)).greyscale().webp({ quality: 82 }).toFile(file);
  console.log(name, readFileSync(file).length >> 10, "KB");
}
