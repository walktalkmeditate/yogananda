import { CITY, drawBoat, drawCity } from "./benares-city.ts";
import { AFLOAT, BIRDS, birdsAt, boatAt, lampsAt, scale, WATERLINE } from "./benares-motion.ts";
import fragment from "./benares.frag.glsl?raw";
import type { Scene } from "./stage.ts";

export const benares: Scene = {
  fragment: fragment.replaceAll("AFLOAT", String(AFLOAT)).replaceAll("BIRDS", String(BIRDS)),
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
};
