import { OFFERED_AT_MOST, ONE_ALTAR } from "@yogananda/core";
import { drawCity } from "./benares-city.ts";
import { drawBluff } from "./encinitas.ts";
import { drawBoat } from "./galilee.ts";
import terrain from "./himalaya-terrain.glsl?raw";
import { aroundTheLamps } from "./life.ts";
import { drawBeach } from "./puri.ts";
import type { Scene } from "./stage.ts";
import finish from "./temple.glsl?raw";
import type { View } from "./view.ts";

const WIDTH = 2.4;

/**
 * Where the water behind the altar is measured from: its far edge, and as many units to the left of the middle as the
 * country starts. The great arch is half as wide as one unit of it. The shader measures that arch in the same way.
 * Upright there is more sky, so the water lies lower behind the pictures.
 */
function seaOf({ left, right, pictures, portrait }: View): { x: number; y: number; size: number } {
  const center = pictures[ONE_ALTAR.indexOf("jesus")]!;
  const across = center.right - center.left;
  const [from, to] = [Math.min(...pictures.map((one) => one.left)), Math.max(...pictures.map((one) => one.right))];
  const size = Math.min((to - from) / 2 + across * 0.4, (right - left) / 2 - across * 0.03);
  return { x: (center.left + center.right) / 2 - 1.2 * size, y: Math.max(...pictures.map((one) => one.bottom)) - across * (portrait ? 0.62 : 0.36), size };
}

/**
 * All five on one altar, in the order they stand on Ananda's, open to one country made of all their places: the snows,
 * the river at Benares, the boat on Galilee, the palms of Puri and the house at Encinitas, on one water.
 */
export const temple: Scene = {
  view: "",
  finish,
  onTheAltar: true,
  sizes: { ICONS: ONE_ALTAR.length, CENTER: ONE_ALTAR.indexOf("jesus") },
  width: WIDTH,
  horizon: () => 0.62,
  /* In the corner of the sky, over the shoulder of the stone screen. */
  moon: [2.3, -9],
  scale: (aspect) => aspect / WIDTH,
  offered({ slot }, { ledge, lamp, lamps }) {
    const size = (lamp.bottom - lamp.top) * 0.3;
    const gaps = lamps.length - 1;
    const inEach = Math.ceil(OFFERED_AT_MOST / gaps);
    const gap = (slot + Math.floor(gaps / 2)) % gaps;
    const [left = 0, right = WIDTH] = lamps.slice(gap, gap + 2);
    return [left + ((right - left) * (Math.floor(slot / gaps) + 1)) / (inEach + 1), ledge - size * 0.55, size];
  },
  textures() {
    const { stone, lights } = drawCity();
    const { bluff, lights: windows } = drawBluff();
    return { uCity: stone, uCityLights: lights, uBluff: bluff, uBluffLights: windows, uBeach: drawBeach().house, uFishingBoat: drawBoat() };
  },
  bakes: [{ name: "uTerrain", fragment: terrain, width: 1536, height: 666 }],
  later: ["uCity", "uCityLights", "uBluff", "uBluffLights", "uBeach", "uFishingBoat"],
  uniforms: (_time, _offered, view) => ({ uSea: seaOf(view).y, uTall: view.portrait ? 1.7 : 1 }),
  water: seaOf,
  life: aroundTheLamps,
  spots: () => ({}),
};
