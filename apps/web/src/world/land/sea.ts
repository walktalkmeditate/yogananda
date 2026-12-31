import { Group } from "three";
import { Water } from "../water.ts";
import { flock } from "./animals.ts";
import type { Land } from "./land.ts";

const WATER = -0.62;
/** How steep the small waves are in fair weather and foul, and how high the swells stand. */
const [FAIR, FOUL] = [{ steep: 0.03, swell: 0.045 }, { steep: 0.075, swell: 0.3 }];

/** Open water to the horizon, under the whole sky. No land is in sight. */
export function makeSea(): Land {
  const group = new Group();
  const water = new Water({ at: WATER, waves: { apart: 2.1, steep: FAIR.steep, toward: 0.35 }, deep: "#0d333c", shallow: "#3a7a7c", swells: 8.5 });
  const gulls = flock(4, { y: 3.2, z: -24, wide: 20, size: 0.32, pace: 1.1 });
  group.add(water.mesh, gulls.group);
  return {
    group,
    water,
    facing: { rises: 0.05, sets: -0.06 },
    weather: { cloud: 0.36, fog: [0.0007, 0.0014, 1.1], ground: WATER },
    moon: { wide: [0.3, 0.14], upright: [0.24, 0.09] },
    fit: (wide) => (wide < 0.8 ? 0.12 : 0.08),
    step({ time, day }) {
      gulls.step(time, day > 0.3);
    },
    tell({ clouds }) {
      water.steep = FAIR.steep + (FOUL.steep - FAIR.steep) * clouds;
      water.swell = FAIR.swell + (FOUL.swell - FAIR.swell) * clouds;
    },
  };
}
