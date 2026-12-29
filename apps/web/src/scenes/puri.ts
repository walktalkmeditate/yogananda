import { fade, gray, line, palm, person, seeded, shape, sheet } from "./drawing.ts";
import view from "./puri.glsl?raw";
import { beachLife } from "./life.ts";
import type { Scene } from "./stage.ts";
import { type Area, openPlaces, standing } from "./standing.ts";

const BIRDS = 7;
const HOUSE = { x: 0.7, y: -0.3, width: 1.25, height: 0.75 };
const GROUND = 0.165;

/**
 * Sri Yukteswar's hermitage by the sea, after its photograph in the 1946 book: arched openings, louvered
 * shutters, plaster falling from the brick, a balustrade of turned posts with its small pediment, and a low
 * wooden story behind. The writing on the pediment is left blank.
 */
export function drawBeach(): { house: HTMLCanvasElement; lights: HTMLCanvasElement } {
  const { canvas, ink } = sheet(HOUSE.x, HOUSE.y, HOUSE.width, HOUSE.height, 1100);
  const glow = sheet(HOUSE.x, HOUSE.y, HOUSE.width, HOUSE.height, 1100, "black");
  glow.ink.shadowColor = "rgba(255,255,255,0.8)";
  glow.ink.shadowBlur = 16;
  const random = seeded(1903);
  const between = (a: number, b: number) => a + (b - a) * random();

  /* The temple of Jagannath, far down the shore. */
  const temple = (x: number, h: number) => {
    const half = h * 0.2;
    const points: [number, number][] = [];
    for (let t = 0; t <= 1; t += 0.05) points.push([x - half * (1 - 0.72 * Math.pow(t, 2.6)), 0.006 - h * t]);
    for (let t = 1; t >= 0; t -= 0.05) points.push([x + half * (1 - 0.72 * Math.pow(t, 2.6)), 0.006 - h * t]);
    shape(ink, points, gray(0.52));
    line(ink, [[x, 0.006 - h], [x, -h * 1.14]], gray(0.5), 0.0022);
  };
  temple(1.4, 0.075);
  temple(1.373, 0.04);

  for (const [x, tall, lean, tone] of [[1.36, 0.23, 0.14, 0.34], [1.42, 0.17, 0.2, 0.42], [1.3, 0.26, -0.08, 0.3]] as const) {
    palm(ink, x, 0.075, tall, lean, tone, random);
  }

  const left = 1.42;
  const right = 1.78;
  const slope = 0.16;
  /** Walls run back toward the left, so heights shrink a little that way. */
  const at = (x: number, height: number): [number, number] => {
    const near = 1 - slope * ((right - x) / (right - left));
    return [x, 0.03 + (GROUND - 0.03) * near - height * near];
  };
  const wall = (x0: number, x1: number, low: number, high: number, fill: string | CanvasGradient) =>
    shape(ink, [at(x0, low), at(x0, high), at(x1, high), at(x1, low)], fill);

  wall(left + 0.03, right - 0.05, 0.13, 0.235, gray(0.3));
  for (let i = 0; i < 34; i += 1) {
    const x = left + 0.035 + i * 0.0083;
    wall(x, x + 0.0055, 0.135, 0.226, gray(between(0.2, 0.46)));
  }
  shape(ink, [at(left + 0.005, 0.232), at(left + 0.02, 0.262), at(right - 0.07, 0.262), at(right - 0.03, 0.228)], gray(0.4));

  wall(left, right, 0, 0.135, fade(ink, [left, 0], [right, 0], [0.6, 0.84, 0.78]));
  for (let i = 0; i < 60; i += 1) {
    ink.fillStyle = gray(between(0.4, 0.66), 0.4);
    const [x, y] = at(between(left, right), between(0, 0.12));
    ink.beginPath();
    ink.ellipse(x, y, between(0.004, 0.02), between(0.003, 0.014), between(0, 3), 0, Math.PI * 2);
    ink.fill();
  }
  for (let row = 0; row < 8; row += 1) {
    for (let i = 0; i < 4; i += 1) {
      const x = left + 0.012 + i * 0.011 + (row % 2) * 0.005;
      wall(x, x + 0.0095, 0.008 + row * 0.008, 0.0145 + row * 0.008, gray(between(0.3, 0.5)));
    }
  }

  const opening = (x: number, wide: number, low: number, high: number, door: boolean, lamplit: boolean) => {
    const arch = (target: CanvasRenderingContext2D, grow: number, fill: string) => {
      const [x0, y0] = at(x - wide / 2 - grow, low);
      const [x1, y1] = at(x + wide / 2 + grow, low);
      const [, top] = at(x, high + grow);
      target.fillStyle = fill;
      target.beginPath();
      target.moveTo(x0, y0);
      target.lineTo(x0, top + 0.009);
      target.quadraticCurveTo((x0 + x1) / 2, top - 0.006, x1, top + 0.009);
      target.lineTo(x1, y1);
      target.fill();
    };
    arch(ink, 0.004, gray(0.9));
    arch(ink, 0, gray(door ? 0.09 : 0.2));
    if (!door) {
      for (let slat = 0; slat < 11; slat += 1) {
        const y = low + 0.004 + (slat / 11) * (high - low - 0.006);
        wall(x - wide / 2 + 0.002, x + wide / 2 - 0.002, y, y + 0.0032, gray(between(0.6, 0.84)));
      }
    }
    if (lamplit) arch(glow.ink, -0.002, gray(door ? 0.95 : 0.6));
  };
  opening(1.475, 0.026, 0.03, 0.09, false, false);
  opening(1.535, 0.024, 0.004, 0.096, true, true);
  opening(1.59, 0.026, 0.03, 0.09, false, true);
  opening(1.65, 0.025, 0.004, 0.096, true, false);
  opening(1.71, 0.026, 0.03, 0.09, false, true);

  wall(left - 0.004, right + 0.006, 0.132, 0.14, gray(0.9));
  wall(left - 0.004, right + 0.006, 0.17, 0.178, gray(0.94));
  for (let i = 0; i < 40; i += 1) {
    const x = left + 0.002 + i * 0.0092;
    wall(x, x + 0.0042, 0.14, 0.171, gray(0.86));
    wall(x - 0.0008, x + 0.005, 0.148, 0.156, gray(0.92));
  }
  for (const x of [left, 1.53, 1.655, right]) wall(x - 0.006, x + 0.006, 0.138, 0.184, gray(0.88));
  const [px, py] = at(1.592, 0.178);
  ink.fillStyle = gray(0.86);
  ink.beginPath();
  ink.ellipse(px, py, 0.026, 0.032, 0, Math.PI, 0);
  ink.fill();
  ink.fillStyle = gray(0.62);
  ink.beginPath();
  ink.ellipse(px, py, 0.017, 0.02, 0, Math.PI, 0);
  ink.fill();

  wall(1.555, 1.635, -0.004, 0.012, gray(0.66));
  wall(1.56, 1.6, 0.012, 0.017, gray(0.42));

  shape(ink, [[left - 0.03, GROUND - 0.024], [right + 0.09, GROUND - 0.002], [right + 0.02, GROUND + 0.012], [left - 0.01, GROUND + 0.002]], gray(0.4, 0.4));
  for (let i = 0; i < 40; i += 1) {
    const x = between(1.66, 1.8);
    line(ink, [[x, GROUND + between(-0.002, 0.012)], [x + between(-0.012, 0.012), GROUND - between(0.004, 0.02)]], gray(between(0.18, 0.42)), 0.0018);
  }

  /* Fishermen's rafts of shaped logs, lashed together and drawn up on the sand. */
  for (const [x, y, long] of [[1.33, 0.235, 0.13], [1.47, 0.305, 0.17], [1.26, 0.35, 0.2]] as const) {
    shape(ink, [[x - long * 0.04, y + 0.012], [x + long * 0.9, y + 0.01], [x + long * 1.1, y + 0.02], [x + long * 0.1, y + 0.026]], gray(0.3, 0.35));
    for (let log = 0; log < 4; log += 1) {
      const low = y + log * long * 0.032;
      const back = x + log * long * 0.03;
      shape(
        ink,
        [[back, low], [back + long * 0.6, low - long * 0.018], [back + long * 0.86, low - long * 0.06], [back + long, low - long * 0.14], [back + long * 0.9, low - long * 0.02], [back + long * 0.62, low + long * 0.03], [back + long * 0.02, low + long * 0.034]],
        fade(ink, [0, low - long * 0.05], [0, low + long * 0.035], [0.5 + 0.05 * log, 0.16]),
      );
    }
    for (const t of [0.22, 0.6]) line(ink, [[x + long * t, y - long * 0.01], [x + long * (t + 0.09), y + long * 0.13]], gray(0.7), 0.0022);
  }
  for (const [x, ground, tall, cloth, seated] of [
    [1.3, 0.155, 0.032, 0.9, false], [1.315, 0.158, 0.03, 0.2, false], [1.36, 0.12, 0.022, 0.85, false],
    [1.7, 0.2, 0.044, 0.94, true], [1.56, 0.282, 0.062, 0.24, false],
  ] as const) person(ink, x, ground, tall, cloth, seated);
  return { house: canvas, lights: glow.canvas };
}

/** The open sky, clear of the palms and the roof. */
const SKY: Area = { left: 1.5, bottom: -0.12 };

export const puri: Scene = {
  view,
  vessel: "hanging",
  sizes: { BIRDS },
  width: 2.4,
  horizon: (portrait) => (portrait ? 0.3 : 0.36),
  moon: [2.05, -0.24],
  scale: (aspect) => (aspect > 1.7 ? aspect / 1.7 : Math.min(1, Math.max(0.52, aspect / 1.35))),
  textures() {
    const { house, lights } = drawBeach();
    return { uHouse: house, uLights: lights };
  },
  uniforms(time) {
    const birds = new Float32Array(BIRDS * 4);
    for (let i = 0; i < BIRDS; i += 1) {
      const turn = time * 0.09 + i * 0.13;
      birds.set([1.95 + 0.38 * Math.cos(turn), -0.12 + 0.035 * Math.sin(turn * 1.3) - 0.012 * (i % 3), 0.0085, 0.25 + 0.45 * Math.sin(time * 4 + i * 2)], i * 4);
    }
    return { uHouseAt: [HOUSE.x, HOUSE.y, HOUSE.width, HOUSE.height], uBirds: birds };
  },
  offered({ slot, where }, view) {
    return [...standing(where ?? openPlaces(view, SKY)[slot]!, view, SKY), view.portrait ? 0.02 : 0.013];
  },
  life: beachLife,
  spots: () => ({
    door: [1.6, 0.06],
    sand: [1.7, 0.18],
  }),
};
