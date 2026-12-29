import { OFFERED_AT_MOST, ONE_ALTAR } from "@yogananda/core";
import { aroundTheLamps } from "./life.ts";
import type { Scene } from "./stage.ts";
import finish from "./temple.glsl?raw";

const WIDTH = 2.4;

/** All five on one altar, in the order they stand on Ananda's. */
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
  life: aroundTheLamps,
  spots: () => ({}),
};
