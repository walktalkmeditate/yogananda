import { CITY, drawBoat, drawCity, nearness } from "./benares-city.ts";
import { AFLOAT, BIRDS, birdsAt, boatAt, lampsAt, scale, WATERLINE } from "./benares-motion.ts";
import view from "./benares.glsl?raw";
import { riverDolphin } from "./life.ts";
import type { Scene } from "./stage.ts";
import { type Area, bobbing, openPlaces, standing } from "./standing.ts";

const FLOWER_SELLER_X = 2.02;

/** The river, out from the foot of the steps. */
const RIVER: Area = { top: (x) => WATERLINE * nearness(x) + 0.03 };

export const benares: Scene = {
  view,
  vessel: "standing",
  sizes: { AFLOAT, BIRDS },
  width: CITY.width,
  horizon: (portrait) => (portrait ? 0.3 : 0.37),
  moon: [1.5, -0.27],
  scale,
  textures() {
    const { stone, lights } = drawCity();
    return { uStone: stone, uLights: lights, uBoatman: drawBoat() };
  },
  uniforms: (time, offered) => ({
    uAfloat: lampsAt(time, offered),
    uBoat: boatAt(time),
    uBirds: birdsAt(time),
    uCity: [CITY.width, CITY.above, CITY.below, WATERLINE],
  }),
  offered(lamp, view) {
    const at = standing(lamp.where ?? openPlaces(view, RIVER)[lamp.slot]!, view, RIVER);
    return [...bobbing(at, lamp), (view.portrait ? 0.022 : 0.016) + 0.085 * Math.min(0.25, at[1])];
  },
  life: riverDolphin(RIVER),
  spots(time) {
    const [x = 0, y = 0, size = 0] = boatAt(time);
    const s = nearness(FLOWER_SELLER_X);
    return {
      boat: [x, y - size * 0.12],
      flowers: [FLOWER_SELLER_X, 0.09 * s],
    };
  },
};
