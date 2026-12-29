import { fade, gray, line, person, seeded, shape, sheet } from "./drawing.ts";
import view from "./galilee.glsl?raw";
import { fishLeaps } from "./life.ts";
import type { Scene } from "./stage.ts";
import { type Area, bobbing, openPlaces, standing } from "./standing.ts";

const WIDTH = 2.4;
const BIRDS = 9;
const FIRE = { x: 2.13, y: 0.235 };

/** A fishing boat of the first century: a deep shell, one mast, its sail furled on a long yard. */
export function drawBoat(): HTMLCanvasElement {
  const { canvas, ink } = sheet(0, 0, 1, 1, 512);
  shape(ink, [[0.05, 0.78], [0.14, 0.88], [0.32, 0.92], [0.66, 0.92], [0.85, 0.87], [0.95, 0.74], [0.8, 0.81], [0.5, 0.835], [0.2, 0.815]], fade(ink, [0, 0.76], [0, 0.92], [0.4, 0.2, 0.06]));
  line(ink, [[0.05, 0.78], [0.2, 0.822], [0.5, 0.842], [0.8, 0.815], [0.95, 0.74]], gray(0.55), 0.008);
  line(ink, [[0.5, 0.84], [0.505, 0.22]], gray(0.14), 0.014);
  line(ink, [[0.2, 0.44], [0.82, 0.16]], gray(0.16), 0.012);
  for (let i = 0; i < 12; i += 1) {
    const t = i / 11;
    const x = 0.21 + 0.6 * t;
    const y = 0.445 - 0.275 * t;
    shape(ink, [[x - 0.03, y + 0.012], [x + 0.03, y - 0.014], [x + 0.026, y + 0.026], [x - 0.02, y + 0.046]], gray(0.62 + 0.2 * (i % 2)));
  }
  line(ink, [[0.505, 0.23], [0.14, 0.79]], gray(0.22), 0.004);
  line(ink, [[0.505, 0.23], [0.88, 0.76]], gray(0.22), 0.004);
  person(ink, 0.26, 0.86, 0.26, 0.72);
  person(ink, 0.38, 0.88, 0.25, 0.3, true);
  person(ink, 0.6, 0.88, 0.26, 0.55, true);
  person(ink, 0.7, 0.86, 0.27, 0.24);
  person(ink, 0.8, 0.84, 0.25, 0.8);
  line(ink, [[0.72, 0.68], [0.9, 0.8], [0.93, 0.95]], gray(0.4), 0.006);
  for (let i = 0; i < 6; i += 1) line(ink, [[0.8 + i * 0.02, 0.79], [0.84 + i * 0.022, 0.96]], gray(0.45, 0.7), 0.003);
  return canvas;
}

/** "They saw a fire of coals there, and fish laid thereon, and bread." Green marks what burns. */
function drawCoals(): HTMLCanvasElement {
  const { canvas, ink } = sheet(0, 0, 2, 1, 256);
  const random = seeded(21);
  for (let i = 0; i < 90; i += 1) {
    const angle = random() * Math.PI * 2;
    const out = Math.sqrt(random());
    ink.fillStyle = `rgba(${18 + random() * 26},${150 + random() * 105},0,1)`;
    ink.beginPath();
    ink.ellipse(1 + Math.cos(angle) * out * 0.4, 0.54 + Math.sin(angle) * out * 0.16, 0.05 + random() * 0.03, 0.03 + random() * 0.02, angle, 0, Math.PI * 2);
    ink.fill();
  }
  const dull = (tone: number) => `rgb(${tone * 255},0,0)`;
  for (let i = 0; i < 15; i += 1) {
    const angle = (i / 15) * Math.PI * 2;
    const size = 0.06 + random() * 0.035;
    ink.fillStyle = dull(0.32 + random() * 0.3);
    ink.beginPath();
    ink.ellipse(1 + Math.cos(angle) * 0.56, 0.56 + Math.sin(angle) * 0.24, size * 1.25, size * 0.85, random() - 0.5, 0, Math.PI * 2);
    ink.fill();
  }
  for (const [x, y, turn] of [[0.9, 0.46, -0.16], [1.1, 0.53, 0.1]] as const) {
    ink.save();
    ink.translate(x, y);
    ink.rotate(turn);
    ink.fillStyle = dull(0.7);
    ink.beginPath();
    ink.ellipse(0, 0, 0.17, 0.045, 0, 0, Math.PI * 2);
    ink.moveTo(0.15, 0);
    ink.lineTo(0.24, -0.05);
    ink.lineTo(0.24, 0.05);
    ink.fill();
    ink.restore();
  }
  for (const [x, y] of [[1.68, 0.66], [1.75, 0.61], [1.71, 0.56]] as const) {
    ink.fillStyle = dull(0.66 + random() * 0.2);
    ink.beginPath();
    ink.ellipse(x, y, 0.1, 0.035, 0, 0, Math.PI * 2);
    ink.fill();
  }
  return canvas;
}

const boatAt = (time: number): [number, number, number, number] => [
  1.66 + 0.05 * Math.sin(time * 0.021),
  0.052 + 0.0012 * Math.sin(time * 0.9),
  0.17,
  0.02 * Math.sin(time * 0.7),
];

/** The lake, down to where the shore crosses it. */
const WATER: Area = { top: 0.018, bottom: (x) => 0.07 + (WIDTH - x) * 0.27 };

export const galilee: Scene = {
  view,
  vessel: "spouted",
  sizes: { BIRDS },
  width: WIDTH,
  horizon: (portrait) => (portrait ? 0.29 : 0.36),
  moon: [1.45, -0.3],
  scale: (aspect) => (aspect > 2.2 ? aspect / 2.2 : Math.min(1, Math.max(0.52, aspect / 1.35))),
  blaze: { at: [FIRE.x, FIRE.y - 0.02], smokes: true },
  textures: () => ({ uBoatDrawing: drawBoat(), uCoals: drawCoals() }),
  uniforms(time) {
    const birds = new Float32Array(BIRDS * 4);
    for (let i = 0; i < BIRDS; i += 1) {
      const along = (time * 0.012 + i * 0.022 + (i % 3) * 0.006) % 1.3;
      const x = 2.7 - along * 2.4;
      const y = -0.2 - 0.05 * Math.sin(along * 4) + (i % 3) * 0.013;
      birds.set([x, y, 0.0085, Math.sin(time * 6.5 + i * 1.7) * 0.8], i * 4);
    }
    return { uBoat: boatAt(time), uBirds: birds };
  },
  offered(lamp, view) {
    const at = standing(lamp.where ?? openPlaces(view, WATER)[lamp.slot]!, view, WATER);
    return [...bobbing(at, lamp), (view.portrait ? 0.021 : 0.013) + 0.1 * at[1]];
  },
  life: fishLeaps(WATER),
  spots(time) {
    const [x, y, size] = boatAt(time);
    return {
      boat: [x, y - size * 0.35],
      coals: [FIRE.x, FIRE.y - 0.01],
    };
  },
};
