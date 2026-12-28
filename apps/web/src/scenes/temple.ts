import { ONE_ALTAR } from "@yogananda/core";
import type { Scene } from "./stage.ts";
import finish from "./temple.glsl?raw";

const WIDTH = 2.4;

/** All five on one altar, in the order they stand on Ananda's. */
export const temple: Scene = {
  view: "",
  finish,
  sizes: { ICONS: ONE_ALTAR.length, CENTER: ONE_ALTAR.indexOf("jesus") },
  width: WIDTH,
  horizon: () => 0.62,
  scale: (aspect) => aspect / WIDTH,
  offered({ place }, { portrait, ledge, lamps }) {
    const size = portrait ? 0.05 : 0.02;
    const along = place * (lamps.length - 1);
    const gap = Math.floor(along);
    const [left = 0, right = WIDTH] = lamps.slice(gap, gap + 2);
    return [left + (right - left) * (0.32 + 0.36 * (along - gap)), ledge - size * 0.6, size];
  },
  spots: () => ({}),
};
