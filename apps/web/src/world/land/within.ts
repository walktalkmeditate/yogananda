import { Group } from "three";
import { Water } from "../water.ts";
import { type Land, onLevel } from "./land.ts";

const WATER = -0.5;

/** The last altar stands on a still, black water under all the stars there are. It is always night here. */
export function makeWithin(): Land {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 2.4, steep: 0.0028, toward: 0.4 }, deep: "#020407", shallow: "#0a141c" });
  group.add(water.mesh);
  return {
    group,
    water,
    always: 0.5,
    facing: { rises: 0.4, sets: 0.6 },
    weather: { cloud: -0.6, fog: [0.0002, 0.0004, 0.6], ground: WATER, starry: 1 },
    moon: { turned: 0.5, high: 0.3 },
    fit: (wide) => (wide < 0.8 ? 0.02 : 0.06),
    touch(at) {
      const on = onLevel(at, WATER);
      if (on && on.z > -40) water.touch(on.x, on.z, at.kind === "move" ? 0.03 : 0.12);
      return on !== undefined;
    },
  };
}
