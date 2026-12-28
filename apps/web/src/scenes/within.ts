import type { Scene } from "./stage.ts";
import view from "./within.glsl?raw";

/** The last altar. Its frame holds dark glass, so the one looking back is the visitor. */
export const within: Scene = {
  view,
  width: 2.4,
  horizon: () => 0.4,
  scale: (aspect) => (aspect > 2.2 ? aspect / 2.2 : Math.min(1, Math.max(0.52, aspect / 1.35))),
  offered({ age, place }, { portrait }) {
    const risen = 1 - Math.exp(-age / 60);
    const x = portrait ? 2.14 + 0.13 * place : 1.5 + 0.7 * place;
    return [x, 0.16 - (0.18 + 0.3 * ((place * 7) % 1)) * risen, 0.016];
  },
  spots: () => ({}),
};
