import { ONE_ALTAR } from "@yogananda/core";
import type { Scene } from "./stage.ts";
import finish from "./temple.glsl?raw";

const WIDTH = 2.4;
/** The spaces between the five lamps on a wide screen, as shares of its width. */
const BETWEEN = [0.252, 0.418, 0.59, 0.755];

/** All five on one altar, in the order they stand on Ananda's. */
export const temple: Scene = {
  view: "",
  finish,
  sizes: { ICONS: ONE_ALTAR.length, CENTER: ONE_ALTAR.indexOf("jesus") },
  width: WIDTH,
  horizon: () => 0.62,
  scale: (aspect) => aspect / WIDTH,
  offered({ place }, portrait, ledge) {
    const size = portrait ? 0.05 : 0.02;
    const gap = Math.floor(place * BETWEEN.length);
    const x = portrait ? 0.95 + 0.5 * place : WIDTH * (BETWEEN[gap]! + 0.07 * (place * BETWEEN.length - gap - 0.5));
    return [x, ledge - size * 0.6, size];
  },
  spots: () => ({}),
};
