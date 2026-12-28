import ledge from "./himalaya-ledge.glsl?raw";
import { gray, line, seeded, sheet } from "./drawing.ts";
import terrain from "./himalaya-terrain.glsl?raw";
import view from "./himalaya.glsl?raw";
import type { Scene } from "./stage.ts";

/** Deodars, the cedars of these hills: a straight stem and long level boughs that droop at the tips. */
function drawTrees(): HTMLCanvasElement {
  const { canvas, ink } = sheet(1.3, -0.28, 0.6, 0.96, 1000);
  const random = seeded(1861);
  const between = (a: number, b: number) => a + (b - a) * random();
  const deodar = (x: number, ground: number, tall: number, tone: number) => {
    line(ink, [[x, ground], [x + tall * 0.008, ground - tall * 0.98]], gray(tone * 0.7), tall * 0.012);
    for (let bough = 0; bough < 120; bough += 1) {
      const t = Math.pow(bough / 120, 0.85);
      const y = ground - tall * (0.08 + 0.9 * t);
      const side = random() < 0.5 ? -1 : 1;
      const reach = tall * (0.215 * Math.pow(1 - t, 0.72) + 0.012) * between(0.45, 1.12);
      const drop = reach * between(0.1, 0.42);
      const shade = tone * between(0.55, 1.3);
      for (let tuft = 0; tuft < 15; tuft += 1) {
        const along = tuft / 14;
        const px = x + side * reach * along;
        const py = y - reach * 0.1 * Math.sin(along * 2.4) + drop * along * along;
        const hang = tall * between(0.007, 0.024) * (1 - along * 0.45);
        line(ink, [[px, py], [px + side * between(0, 0.004), py + hang]], gray(shade, 0.8), tall * between(0.004, 0.0085));
      }
    }
  };
  deodar(1.5, 0.62, 0.5, 0.24);
  deodar(1.73, 0.6, 0.36, 0.3);
  deodar(1.41, 0.64, 0.4, 0.2);
  deodar(1.6, 0.66, 0.46, 0.16);
  deodar(1.47, 0.68, 0.34, 0.13);
  return canvas;
}

export const himalaya: Scene = {
  view,
  width: 2.4,
  horizon: (portrait) => (portrait ? 0.34 : 0.4),
  scale: (aspect) => (aspect > 2.2 ? aspect / 2.2 : Math.min(1, Math.max(0.56, aspect / 1.35))),
  snow: true,
  blaze: { at: [2.15, 0.09], smokes: false },
  textures: () => ({ uTrees: drawTrees() }),
  bakes: [
    { name: "uTerrain", fragment: terrain, width: 1536, height: 666 },
    { name: "uRock", fragment: ledge, width: 1000, height: 1420 },
  ],
  uniforms: (time) => ({
    uEagle: [1.5 + 0.22 * Math.cos(time * 0.11), -0.27 + 0.05 * Math.sin(time * 0.11), 0.023, 0.34 + 0.07 * Math.sin(time * 0.4)],
  }),
  offered({ age, place }, { portrait }) {
    const climbed = (1 - Math.exp(-age / 160)) * (0.35 + 0.65 * place);
    if (portrait) return [2.14 + 0.13 * place, 0.33 - 0.13 * climbed, 0.016 - 0.005 * climbed];
    return [1.74 + 0.28 * climbed + 0.02 * Math.sin(place * 40), 0.33 - 0.15 * climbed, 0.014 - 0.005 * climbed];
  },
  spots: () => ({
    fire: [2.15, 0.09],
    blanket: [2.265, 0.105],
  }),
};
