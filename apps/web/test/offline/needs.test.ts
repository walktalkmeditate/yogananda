import { expect, test } from "vitest";
import { whatTheyNeed } from "../../src/offline/needs.ts";

const FILES = new Map([
  ["look.1.css", "@font-face { src: url(/_astro/eczar-latin-ext.1.woff2) } @font-face { src: url(/_astro/eczar-greek.1.woff2) }"],
  ["run.1.js", 'import "./room.1.js"'],
  ["room.1.js", 'new Worker("/_astro/drawings.1.js")'],
  ["drawings.1.js", ""],
  ["jesus.1.jpg", ""],
  ["eczar-latin-ext.1.woff2", ""],
  ["eczar-greek.1.woff2", ""],
  ["chapter.1.css", ""],
]);

test("a page needs what it names, and what that names in turn", () => {
  const page = '<link href="/_astro/look.1.css"><img src="/_astro/jesus.1.jpg"><script src="/_astro/run.1.js"></script>';
  expect(whatTheyNeed([page], FILES)).toEqual(["drawings.1.js", "eczar-latin-ext.1.woff2", "jesus.1.jpg", "look.1.css", "room.1.js", "run.1.js"]);
});

test("a page doesn't need what it only brings when someone comes to it", () => {
  const files = new Map([["face.1.webp", ""], ["mother.1.webp", ""]]);
  expect(whatTheyNeed(['<img src="/_astro/face.1.webp"><img data-src="/_astro/mother.1.webp">'], files)).toEqual(["face.1.webp"]);
});

test("leaves out the notes of songs, which are kept once somebody has heard them", () => {
  const files = new Map([["sky.1.js", "flute-69.1.mp3 galaxies.1.bin"], ["flute-69.1.mp3", ""], ["galaxies.1.bin", ""]]);
  expect(whatTheyNeed(['<script src="/_astro/sky.1.js">'], files)).toEqual(["galaxies.1.bin", "sky.1.js"]);
});
