import type { Scene } from "./stage.ts";
import view from "./within.glsl?raw";

/** The order in which lamps fill a ring in the glass, around where the light forms. */
const AROUND = [0, 4, 2, 6, 1, 5, 3, 7];

/** The last altar. Its frame holds dark glass, so the one looking back is the visitor. */
export const within: Scene = {
  view,
  onTheAltar: true,
  width: 2.4,
  horizon: () => 0.4,
  scale: (aspect) => (aspect > 2.2 ? aspect / 2.2 : Math.min(1, Math.max(0.52, aspect / 1.35))),
  offered({ slot }, { picture }) {
    const across = picture.right - picture.left;
    const angle = (AROUND[slot]! / 8) * 2 * Math.PI;
    return [
      picture.left + across * (0.5 + 0.35 * Math.sin(angle)),
      picture.top + across * (0.6 - 0.35 * Math.cos(angle)),
      across * 0.06,
    ];
  },
  spots: () => ({}),
};
