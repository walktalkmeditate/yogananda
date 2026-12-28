import { CITY, drawBoat, drawCity, nearness } from "./benares-city.ts";
import { AFLOAT, BIRDS, birdsAt, boatAt, lampsAt, scale, WATERLINE } from "./benares-motion.ts";
import view from "./benares.glsl?raw";
import type { Scene } from "./stage.ts";

const FLOWER_SELLER_X = 2.02;

export const benares: Scene = {
  view,
  sizes: { AFLOAT, BIRDS },
  width: CITY.width,
  horizon: (portrait) => (portrait ? 0.3 : 0.37),
  scale,
  textures() {
    const { stone, lights } = drawCity();
    return { uStone: stone, uLights: lights, uBoatman: drawBoat() };
  },
  uniforms: (time) => ({
    uAfloat: lampsAt(time),
    uBoat: boatAt(time),
    uBirds: birdsAt(time),
    uCity: [CITY.width, CITY.above, CITY.below, WATERLINE],
  }),
  offered({ age, place }, portrait) {
    const out = 0.27 - (0.13 + 0.09 * place) * (1 - Math.exp(-age / 90));
    const x = portrait ? 2.14 + 0.13 * place : 2.08 - (0.25 + 0.6 * place) * (1 - Math.exp(-age / 260));
    const y = WATERLINE * nearness(x) + out;
    return [x, y, 0.0035 + 0.075 * y];
  },
  spots(time) {
    const [x = 0, y = 0, size = 0] = boatAt(time);
    const s = nearness(FLOWER_SELLER_X);
    return {
      boat: [x, y - size * 0.12, size * 0.5, size * 0.25],
      flowers: [FLOWER_SELLER_X, 0.09 * s, 0.05, 0.05],
    };
  },
};
