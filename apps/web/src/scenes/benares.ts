import { CITY, drawBoat, drawCity, nearness } from "./benares-city.ts";
import fragment from "./benares.frag.glsl?raw";
import type { Scene } from "./stage.ts";

const AFLOAT = 26;
const BIRDS = 14;
const CROSSING_S = 170;
const WATERLINE = 0.17;

/** Lamps set on the river: x along the bank, `depth` out from it, in the city's own units. */
const lamps = Array.from({ length: AFLOAT }, (_, i) => {
  const spread = (i * 0.618034) % 1;
  return {
    start: ((i * 0.7548776) % 1) * CITY.width,
    out: 0.012 + 0.27 * Math.pow(spread, 1.7),
    speed: 0.0045 + 0.004 * ((i * 0.41) % 1),
    bob: i * 2.4,
  };
});

/** One boat, going down the river and later coming back up it. */
function boatAt(time: number): number[] {
  const trip = time / CROSSING_S + 0.32;
  const down = Math.floor(trip) % 2 === 0;
  const along = trip % 1;
  const x = 0.5 + (down ? 1 - along : along) * (CITY.width - 0.35);
  const y = WATERLINE * nearness(x) + (down ? 0.055 : 0.1);
  return [x, y + Math.sin(time * 0.8) * 0.0012, 0.035 + y * 0.72, down ? -1 : 1];
}

/** A flock wheeling over the rooftops: x, y, size, and how far the wings are raised. */
function birdsAt(time: number): Float32Array {
  const birds = new Float32Array(BIRDS * 4);
  for (let i = 0; i < BIRDS; i += 1) {
    const turn = time * 0.13 + i * 0.09 + Math.sin(i * 5.1) * 0.35;
    const x = 1.72 + Math.cos(turn) * (0.34 + 0.05 * Math.sin(i * 3.7));
    const y = -0.29 + Math.sin(turn) * 0.05 + Math.sin(i * 9.3 + time * 0.2) * 0.026;
    const wing = Math.sin(time * 9 + i * 2.3) * (0.55 + 0.45 * Math.sin(time * 0.7 + i));
    birds.set([x, y, 0.0062 + 0.0022 * Math.sin(turn + 1), wing], i * 4);
  }
  return birds;
}

export const benares: Scene = {
  fragment: fragment.replaceAll("AFLOAT", String(AFLOAT)).replaceAll("BIRDS", String(BIRDS)),
  horizon: (portrait) => (portrait ? 0.3 : 0.37),
  scale: (aspect) => Math.min(1, Math.max(0.52, aspect / 1.35)),
  textures() {
    const { stone, lights } = drawCity();
    return { uStone: stone, uLights: lights, uBoatman: drawBoat() };
  },
  uniforms(time) {
    const afloat = new Float32Array(AFLOAT * 4);
    lamps.forEach((lamp, i) => {
      const x = (((lamp.start - time * lamp.speed) % CITY.width) + CITY.width) % CITY.width;
      const y = WATERLINE * nearness(x) + lamp.out + 0.004;
      const size = 0.0035 + 0.075 * y;
      const edge = Math.min(1, Math.min(x, CITY.width - x) / 0.08);
      const flicker = 0.85 + 0.15 * Math.sin(time * 5.1 + lamp.bob) * Math.sin(time * 2.3 + lamp.bob);
      afloat.set([x, y + Math.sin(time * 0.9 + lamp.bob) * size * 0.06, size, edge * flicker], i * 4);
    });
    return {
      uAfloat: afloat,
      uBoat: boatAt(time),
      uBirds: birdsAt(time),
      uCity: [CITY.width, CITY.above, CITY.below, WATERLINE],
    };
  },
};
