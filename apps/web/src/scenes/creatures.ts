import { blank, gray, person } from "./drawing.ts";

/** Every small creature, in the order they are drawn on one sheet. All face right. */
export const KINDS = [
  "fish", "river-dolphin", "sea-dolphin", "whale", "fluke", "turtle",
  "turtle-pulling", "sanderling", "sanderling-running", "walker",
] as const;
export type Kind = (typeof KINDS)[number];

const ACROSS = 4;
const DOWN = Math.ceil(KINDS.length / ACROSS);
/** Each has a box twice as wide as it is tall, this many pixels to a side. */
const BOX = 128;

type Point = readonly [number, number];

/** Where a creature is on the sheet: left, top, width and height, as shares of it. */
export function boxOf(kind: Kind): [left: number, top: number, width: number, height: number] {
  const i = KINDS.indexOf(kind);
  return [(i % ACROSS) / ACROSS, Math.floor(i / ACROSS) / DOWN, 1 / ACROSS, 1 / DOWN];
}

export function drawCreatures(): HTMLCanvasElement {
  const canvas = blank(ACROSS * 2 * BOX, DOWN * BOX);
  const ink = canvas.getContext("2d")!;

  /** A smooth closed shape through the middle of each side, darker above and pale below, as animals are. */
  const body = (points: Point[], back: number, belly: number) => {
    const tops = points.map(([, y]) => y);
    const shade = ink.createLinearGradient(0, Math.min(...tops), 0, Math.max(...tops));
    shade.addColorStop(0, gray(back));
    shade.addColorStop(0.55, gray(back * 0.92));
    shade.addColorStop(1, gray(belly));
    ink.fillStyle = shade;
    ink.beginPath();
    points.forEach((point, i) => {
      const next = points[(i + 1) % points.length]!;
      const middle: Point = [(point[0] + next[0]) / 2, (point[1] + next[1]) / 2];
      if (!i) {
        const last = points.at(-1)!;
        ink.moveTo((last[0] + point[0]) / 2, (last[1] + point[1]) / 2);
      }
      ink.quadraticCurveTo(point[0], point[1], middle[0], middle[1]);
    });
    ink.fill();
  };
  const sharp = (points: Point[], tone: number) => {
    ink.fillStyle = gray(tone);
    ink.beginPath();
    points.forEach(([x, y], i) => (i ? ink.lineTo(x, y) : ink.moveTo(x, y)));
    ink.fill();
  };
  const round = (x: number, y: number, wide: number, tall: number, tone: number, turn = 0) => {
    ink.fillStyle = gray(tone);
    ink.beginPath();
    ink.ellipse(x, y, wide, tall, turn, 0, Math.PI * 2);
    ink.fill();
  };
  const stroke = (points: Point[], tone: number, width: number) => {
    ink.strokeStyle = gray(tone);
    ink.lineWidth = width;
    ink.lineCap = "round";
    ink.beginPath();
    points.forEach(([x, y], i) => (i ? ink.lineTo(x, y) : ink.moveTo(x, y)));
    ink.stroke();
  };

  const turtle = (pulling: boolean) => {
    if (pulling) {
      sharp([[1.28, 0.62], [1.62, 0.93], [1.5, 0.96], [1.12, 0.74]], 0.36);
      sharp([[1.3, 0.36], [1.58, 0.2], [1.46, 0.16], [1.14, 0.32]], 0.3);
    } else {
      sharp([[1.24, 0.66], [0.98, 0.97], [0.86, 0.94], [1.04, 0.7]], 0.36);
      sharp([[1.24, 0.34], [1.02, 0.14], [0.92, 0.18], [1.06, 0.36]], 0.3);
    }
    sharp([[0.46, 0.66], [0.22, 0.86], [0.34, 0.9], [0.62, 0.74]], 0.34);
    round(1.6, 0.48, 0.17, 0.12, 0.42);
    round(1.66, 0.44, 0.02, 0.02, 0.05);
    body([[1.5, 0.5], [1.32, 0.3], [0.98, 0.2], [0.6, 0.27], [0.32, 0.48], [0.6, 0.76], [1.0, 0.82], [1.34, 0.72]], 0.5, 0.26);
    for (const x of [0.62, 0.86, 1.1, 1.32]) stroke([[x, 0.3], [x - 0.05, 0.5], [x, 0.74]], 0.3, 0.018);
    stroke([[0.38, 0.5], [0.86, 0.47], [1.46, 0.5]], 0.32, 0.018);
  };
  const sanderling = (running: boolean) => {
    stroke(running ? [[0.92, 0.6], [1.12, 0.78], [1.22, 0.95]] : [[0.98, 0.6], [1.0, 0.95]], 0.1, 0.035);
    stroke(running ? [[0.88, 0.6], [0.72, 0.78], [0.56, 0.86]] : [[0.88, 0.6], [0.88, 0.95]], 0.1, 0.035);
    body([[1.38, 0.3], [1.24, 0.16], [1.06, 0.24], [0.72, 0.32], [0.38, 0.5], [0.66, 0.62], [1.02, 0.66], [1.24, 0.5]], 0.3, 1);
    stroke([[1.33, 0.27], [1.6, 0.31]], 0.06, 0.035);
    round(1.24, 0.25, 0.018, 0.018, 0.03);
  };

  const draw: Record<Kind, () => void> = {
    fish() {
      sharp([[0.46, 0.5], [0.12, 0.2], [0.2, 0.5], [0.12, 0.82]], 0.4);
      sharp([[1.3, 0.32], [0.94, 0.12], [0.62, 0.36]], 0.36);
      body([[1.86, 0.5], [1.5, 0.28], [1.0, 0.24], [0.42, 0.44], [0.42, 0.56], [1.0, 0.8], [1.5, 0.72]], 0.42, 0.98);
      round(1.62, 0.45, 0.035, 0.035, 0.04);
    },
    "river-dolphin"() {
      sharp([[1.22, 0.6], [1.12, 0.92], [0.92, 0.64]], 0.26);
      sharp([[0.34, 0.5], [0.02, 0.28], [0.12, 0.52], [0.02, 0.78], [0.36, 0.58]], 0.3);
      stroke([[1.5, 0.55], [1.74, 0.6], [1.97, 0.585]], 0.36, 0.055);
      body([[1.98, 0.6], [1.66, 0.53], [1.52, 0.36], [1.28, 0.28], [1.0, 0.24], [0.7, 0.34], [0.36, 0.48], [0.06, 0.36], [0.16, 0.54], [0.06, 0.72], [0.44, 0.62], [0.86, 0.72], [1.28, 0.7], [1.56, 0.64], [1.7, 0.62]], 0.34, 0.6);
    },
    "sea-dolphin"() {
      sharp([[1.16, 0.28], [0.9, 0.02], [0.84, 0.3]], 0.28);
      sharp([[1.3, 0.62], [1.1, 0.92], [1.08, 0.62]], 0.26);
      sharp([[0.34, 0.48], [0.02, 0.24], [0.12, 0.5], [0.02, 0.78], [0.36, 0.58]], 0.28);
      stroke([[1.6, 0.54], [1.9, 0.57]], 0.34, 0.085);
      body([[1.92, 0.56], [1.66, 0.46], [1.5, 0.32], [1.16, 0.24], [0.8, 0.28], [0.4, 0.46], [0.04, 0.32], [0.16, 0.54], [0.04, 0.76], [0.44, 0.6], [0.9, 0.7], [1.36, 0.68], [1.68, 0.62]], 0.32, 0.86);
    },
    whale() {
      body([[1.98, 1.02], [1.76, 0.72], [1.36, 0.58], [0.96, 0.6], [0.6, 0.7], [0.3, 0.82], [0.02, 1.02], [1.0, 1.08]], 0.3, 0.16);
      for (const [x, y] of [[0.52, 0.74], [0.4, 0.79], [0.29, 0.84]] as const) round(x, y, 0.045, 0.03, 0.26);
      for (let i = 0; i < 16; i += 1) round(0.7 + ((i * 0.618) % 1) * 1.05, 0.68 + ((i * 0.38) % 1) * 0.2, 0.02 + 0.012 * (i % 3), 0.014, 0.62);
    },
    fluke() {
      body([[1.0, 1.05], [0.9, 0.72], [0.5, 0.46], [0.1, 0.36], [0.04, 0.2], [0.5, 0.2], [0.88, 0.32], [1.0, 0.42], [1.12, 0.32], [1.5, 0.2], [1.96, 0.2], [1.9, 0.36], [1.5, 0.46], [1.1, 0.72]], 0.26, 0.14);
    },
    turtle: () => turtle(false),
    "turtle-pulling": () => turtle(true),
    sanderling: () => sanderling(false),
    "sanderling-running": () => sanderling(true),
    walker() {
      stroke([[1.26, 0.98], [1.32, 0.28]], 0.16, 0.03);
      person(ink, 1.0, 0.98, 0.94, 0.2);
    },
  };

  for (const kind of KINDS) {
    const [left, top] = boxOf(kind);
    ink.setTransform(BOX, 0, 0, BOX, left * canvas.width, top * canvas.height);
    ink.save();
    ink.beginPath();
    ink.rect(0, 0, 2, 1);
    ink.clip();
    draw[kind]();
    ink.restore();
  }
  return canvas;
}
