import ledge from "./himalaya-ledge.glsl?raw";
import { fade, gray, line, seeded, sheet } from "./drawing.ts";
import terrain from "./himalaya-terrain.glsl?raw";
import view from "./himalaya.glsl?raw";
import type { Scene } from "./stage.ts";
import type { View } from "./view.ts";
import { type Area, openPlaces, standing } from "./standing.ts";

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

/** The golden palace of chapter 34: white is brightest gold. Domes, an arcade lit from inside, and steps down to a garden. */
function drawPalace(): HTMLCanvasElement {
  const { canvas, ink } = sheet(0, 0, 1, 0.62, 900);
  const random = seeded(34);
  const FOOT = 0.6;
  const wall = (x: number, y: number, wide: number, tall: number, tone: number) => {
    ink.fillStyle = fade(ink, [0, y - tall], [0, y], [tone * 1.15, tone * 0.7]);
    ink.fillRect(x - wide / 2, y - tall, wide, tall);
    ink.fillStyle = gray(tone * 1.7);
    ink.fillRect(x - wide / 2 - 0.004, y - tall, wide + 0.008, 0.005);
  };
  const arches = (x: number, y: number, wide: number, many: number, tall: number) => {
    const each = wide / many;
    for (let i = 0; i < many; i += 1) {
      const mid = x - wide / 2 + each * (i + 0.5);
      const half = each * 0.33;
      ink.fillStyle = fade(ink, [0, y - tall], [0, y], [0.72, 1]);
      ink.beginPath();
      ink.moveTo(mid - half, y);
      ink.lineTo(mid - half, y - tall * 0.55);
      ink.quadraticCurveTo(mid - half, y - tall * 0.85, mid, y - tall);
      ink.quadraticCurveTo(mid + half, y - tall * 0.85, mid + half, y - tall * 0.55);
      ink.lineTo(mid + half, y);
      ink.fill();
    }
  };
  const dome = (x: number, y: number, wide: number, tone: number) => {
    const r = wide / 2;
    const shade = ink.createRadialGradient(x - r * 0.35, y - r * 0.9, r * 0.1, x, y - r * 0.5, r * 1.5);
    shade.addColorStop(0, gray(Math.min(1, tone * 1.9)));
    shade.addColorStop(0.45, gray(tone));
    shade.addColorStop(1, gray(tone * 0.42));
    ink.fillStyle = shade;
    ink.beginPath();
    ink.moveTo(x - r * 0.86, y);
    ink.bezierCurveTo(x - r * 1.28, y - r * 0.72, x - r * 0.62, y - r * 1.3, x, y - r * 1.72);
    ink.bezierCurveTo(x + r * 0.62, y - r * 1.3, x + r * 1.28, y - r * 0.72, x + r * 0.86, y);
    ink.fill();
    line(ink, [[x, y - r * 1.68], [x, y - r * 2.15]], gray(0.95), Math.max(0.0016, r * 0.05));
    ink.fillStyle = gray(1);
    ink.beginPath();
    ink.arc(x, y - r * 2.0, Math.max(0.0018, r * 0.075), 0, Math.PI * 2);
    ink.fill();
    for (let rib = -2; rib <= 2; rib += 1) {
      line(ink, [[x + r * 0.3 * rib, y - r * 0.02], [x + r * 0.34 * rib, y - r * 0.7], [x, y - r * 1.66]], gray(tone * 1.5, 0.28), r * 0.03);
    }
  };
  const tower = (x: number, foot: number, wide: number, tall: number, tone: number) => {
    wall(x, foot, wide, tall, tone);
    for (let floor = 0; floor < 3; floor += 1) arches(x, foot - tall * (0.16 + 0.29 * floor), wide * 0.72, 1, tall * 0.15);
    wall(x, foot - tall, wide * 1.35, 0.008, tone * 1.3);
    arches(x, foot - tall - 0.008, wide * 1.1, 3, 0.022);
    dome(x, foot - tall - 0.026, wide * 1.15, tone * 1.2);
  };
  tower(0.085, FOOT - 0.05, 0.05, 0.2, 0.3);
  tower(0.915, FOOT - 0.05, 0.05, 0.2, 0.3);
  wall(0.5, FOOT - 0.05, 0.8, 0.1, 0.32);
  arches(0.5, FOOT - 0.056, 0.77, 22, 0.066);
  tower(0.225, FOOT - 0.05, 0.062, 0.265, 0.36);
  tower(0.775, FOOT - 0.05, 0.062, 0.265, 0.36);
  wall(0.5, FOOT - 0.05, 0.44, 0.175, 0.4);
  arches(0.5, FOOT - 0.15, 0.42, 13, 0.052);
  arches(0.5, FOOT - 0.056, 0.42, 9, 0.078);
  for (const x of [0.33, 0.67]) dome(x, FOOT - 0.225, 0.085, 0.48);
  wall(0.5, FOOT - 0.05, 0.2, 0.225, 0.5);
  arches(0.5, FOOT - 0.052, 0.13, 1, 0.155);
  arches(0.5, FOOT - 0.222, 0.17, 5, 0.034);
  wall(0.5, FOOT - 0.275, 0.155, 0.02, 0.6);
  dome(0.5, FOOT - 0.293, 0.17, 0.56);
  for (let step = 0; step < 7; step += 1) wall(0.5, FOOT - 0.05 + 0.008 * (step + 1), 0.24 + 0.075 * step, 0.008, 0.5 - 0.045 * step);
  for (let jewel = 0; jewel < 150; jewel += 1) {
    ink.fillStyle = gray(1, 0.5 + 0.5 * random());
    ink.beginPath();
    ink.arc(0.12 + 0.76 * random(), FOOT - 0.055 - 0.17 * random() ** 1.6, 0.0009 + 0.0012 * random(), 0, Math.PI * 2);
    ink.fill();
  }
  return canvas;
}

/** Where the rock wall ends and the open valley begins. */
const CLIFF_EDGE = 1.82;
/** With less room than this beside the picture, the palace appears over it. */
const NARROWEST_PALACE = 0.2;
/** How long after a lamp is let go the palace starts to show. */
const PALACE_AFTER_S = 2.2;
/** How long the palace takes to gather, when it starts to go, and when it is gone. */
const [GATHERED_S, GOING_S, GONE_S] = [3.5, 10, 16];
const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

/** The palace: its place in the clouds between the picture and the cliff, how wide it is, and how far it is here. */
export function palaceNow(age: number, { left, picture }: View): [x: number, y: number, width: number, here: number] {
  const since = age - PALACE_AFTER_S;
  const here = smooth(since / GATHERED_S) * (1 - smooth((since - GOING_S) / (GONE_S - GOING_S)));
  const beside = picture.right + (picture.right - picture.left) * 0.13;
  const above = CLIFF_EDGE - beside < NARROWEST_PALACE;
  const from = above ? left : beside;
  const wide = Math.max(NARROWEST_PALACE, Math.min(0.5, CLIFF_EDGE - from));
  return [CLIFF_EDGE - Math.max(wide, CLIFF_EDGE - from) / 2, above ? picture.top - 0.05 : 0.1, wide, here];
}

/** The rock wall over the cave. */
const CLIFF: Area = { left: 1.9, top: -0.36, bottom: -0.03 };

export const himalaya: Scene = {
  view,
  vessel: "stone",
  width: 2.4,
  horizon: (portrait) => (portrait ? 0.34 : 0.4),
  moon: [1.02, -0.36],
  scale: (aspect) => (aspect > 2.2 ? aspect / 2.2 : Math.min(1, Math.max(0.56, aspect / 1.35))),
  snow: true,
  blaze: { at: [2.15, 0.09], smokes: false },
  textures: () => ({ uTrees: drawTrees(), uPalaceDrawing: drawPalace() }),
  bakes: [
    { name: "uTerrain", fragment: terrain, width: 1536, height: 666 },
    { name: "uRock", fragment: ledge, width: 1000, height: 1420 },
  ],
  uniforms: (time, offered, view) => ({
    uPalace: palaceNow(offered.at(-1)?.age ?? Infinity, view),
    uEagle: [1.5 + 0.22 * Math.cos(time * 0.11), -0.27 + 0.05 * Math.sin(time * 0.11), 0.023, 0.34 + 0.07 * Math.sin(time * 0.4)],
  }),
  offered({ slot, where }, view) {
    return [...standing(where ?? openPlaces(view, CLIFF)[slot]!, view, CLIFF), view.portrait ? 0.034 : 0.026];
  },
  spots: () => ({
    fire: [2.15, 0.09],
    blanket: [2.265, 0.105],
  }),
};
