import { gray, seeded } from "../scenes/drawing.ts";

type Ink = CanvasRenderingContext2D;

/** A ring of petals: how far out they begin, how many, how long and wide, how pointed, and how pale. In flower heads. */
type Ring = readonly [from: number, count: number, long: number, wide: number, pointed: number, tone: number];

interface Kind {
  name: string;
  rings: readonly Ring[];
  heart: (ink: Ink, random: () => number) => void;
}

const dot = (ink: Ink, x: number, y: number, r: number, tone: number): void => {
  ink.fillStyle = gray(tone);
  ink.beginPath();
  ink.arc(x, y, r, 0, Math.PI * 2);
  ink.fill();
};
const seeds = (count: number, out: number, r: number, tone: number) => (ink: Ink, random: () => number) => {
  dot(ink, 0, 0, out * 1.25, tone * 0.55);
  for (let i = 0; i < count; i += 1) {
    const [turn, far] = [random() * Math.PI * 2, Math.sqrt(random()) * out];
    dot(ink, Math.cos(turn) * far, Math.sin(turn) * far, r, tone * (0.8 + 0.4 * random()));
  }
};

/** One of these waits each day. */
export const KINDS: readonly Kind[] = [
  { name: "rose", rings: [[0.34, 7, 0.68, 0.74, 0, 0.5], [0.22, 6, 0.6, 0.68, 0, 0.6], [0.12, 5, 0.46, 0.54, 0, 0.7], [0.03, 4, 0.32, 0.4, 0, 0.8]], heart: (ink) => dot(ink, 0, 0, 0.09, 0.34) },
  { name: "lotus", rings: [[0.12, 10, 0.94, 0.36, 1, 0.58], [0.1, 9, 0.78, 0.33, 1, 0.72], [0.06, 7, 0.56, 0.28, 1, 0.86]], heart: seeds(14, 0.14, 0.022, 0.7) },
  { name: "marigold", rings: [[0.56, 17, 0.42, 0.32, 0, 0.5], [0.38, 15, 0.36, 0.29, 0, 0.6], [0.21, 12, 0.3, 0.25, 0, 0.7], [0.05, 8, 0.24, 0.21, 0, 0.78]], heart: (ink) => dot(ink, 0, 0, 0.07, 0.5) },
  { name: "frangipani", rings: [[0.02, 5, 0.98, 0.66, 0.3, 0.88]], heart: (ink) => [0.2, 0.13, 0.07].forEach((r, i) => dot(ink, 0, 0, r, [0.72, 0.6, 0.45][i]!)) },
  { name: "hibiscus", rings: [[0.05, 5, 0.96, 0.92, 0, 0.62]], heart: seeds(10, 0.1, 0.03, 0.85) },
];

/** The drawing's size, in flower heads, and where the head is. The stem lies away to the left. */
export const SHEET = { wide: 3.5, high: 2.3 };
const HEAD = { x: 2.3, y: 1.05, tilt: -0.16, flat: 0.84 };
const GROUND = 1.98;

function petal(ink: Ink, [, , long, wide, pointed, tone]: Ring, shade: number): void {
  const half = wide / 2;
  ink.beginPath();
  ink.moveTo(0, 0);
  ink.bezierCurveTo(half * 0.9, long * 0.12, half * 1.25, long * (0.72 - 0.16 * pointed), pointed ? half * 0.12 : half * 0.72, long * (1 - 0.06 * (1 - pointed)));
  ink.quadraticCurveTo(0, long * (pointed ? 1.04 : 1.07), pointed ? -half * 0.12 : -half * 0.72, long * (1 - 0.06 * (1 - pointed)));
  ink.bezierCurveTo(-half * 1.25, long * (0.72 - 0.16 * pointed), -half * 0.9, long * 0.12, 0, 0);
  const light = ink.createLinearGradient(0, 0, 0, long);
  light.addColorStop(0, gray(tone * 0.42 + shade * 0.5));
  light.addColorStop(0.6, gray(tone * 0.86 + shade));
  light.addColorStop(1, gray(Math.min(1, tone * 1.16 + shade)));
  ink.fillStyle = light;
  ink.fill();
  ink.lineWidth = 0.014;
  ink.strokeStyle = gray(0.06, 0.55);
  ink.stroke();
  ink.lineWidth = 0.008;
  ink.strokeStyle = gray(0.1, 0.22);
  ink.beginPath();
  for (const side of [-0.3, 0, 0.3]) {
    ink.moveTo(0, long * 0.16);
    ink.quadraticCurveTo(half * side, long * 0.5, half * side * 1.3, long * 0.86);
  }
  ink.stroke();
}

function leaf(ink: Ink, x: number, y: number, long: number, turn: number, tone: number): void {
  ink.save();
  ink.translate(x, y);
  ink.rotate(turn);
  petal(ink, [0, 1, long, long * 0.44, 1, tone], 0);
  ink.restore();
}

/** A flower lying on stone, in grays. `gone` is how much of it has fallen, 0 to 1: its petals lie around it. Says how many. */
export function drawBlossom(ink: Ink, kind: Kind, seed: number, gone: number): number {
  const random = seeded(seed);
  ink.lineCap = "round";
  ink.lineJoin = "round";
  ink.fillStyle = gray(0, 0.4);
  ink.beginPath();
  ink.ellipse(1.9, GROUND, 1.5, 0.17, 0, 0, Math.PI * 2);
  ink.fill();

  /* The head sinks as it empties. */
  const head = { x: HEAD.x, y: HEAD.y + 0.42 * gone };
  for (const [width, tone] of [[0.1, 0.12], [0.066, 0.36]] as const) {
    ink.strokeStyle = gray(tone);
    ink.lineWidth = width;
    ink.beginPath();
    ink.moveTo(0.16, GROUND - 0.08);
    ink.bezierCurveTo(1.1, GROUND - 0.06, 1.7, GROUND - 0.12, head.x, head.y);
    ink.stroke();
  }
  leaf(ink, 0.95, GROUND - 0.1, 0.74, Math.PI * 0.72, 0.3);
  leaf(ink, 1.2, GROUND - 0.16, 0.62, -Math.PI * 0.16 - Math.PI / 2, 0.36);

  const lying: { ring: Ring; at: number }[] = [];
  ink.save();
  ink.translate(head.x, head.y);
  ink.rotate(HEAD.tilt * (1 - 2 * gone));
  dot(ink, 0, 0, 0.13, 0.26);
  ink.scale(1, HEAD.flat);
  for (const [nth, ring] of kind.rings.entries()) {
    const [from, count] = ring;
    const start = random() * Math.PI;
    for (let i = 0; i < count; i += 1) {
      const turn = start + ((i + 0.24 * (random() - 0.5)) / count) * Math.PI * 2;
      /* The outer petals go first. */
      const [falls, size] = [0.04 + (0.94 * (nth + random())) / kind.rings.length, 0.93 + 0.14 * random()];
      if (falls < gone) {
        lying.push({ ring, at: falls });
        continue;
      }
      ink.save();
      ink.rotate(turn);
      ink.translate(0, from);
      ink.scale(size, size);
      /* Light falls from the upper left. */
      petal(ink, ring, 0.09 * Math.cos(turn - Math.PI * 0.75));
      ink.restore();
    }
  }
  kind.heart(ink, random);
  ink.restore();

  for (const { ring, at } of lying) {
    const own = seeded(Math.round(at * 1e6));
    ink.save();
    ink.translate(0.9 + 2.3 * own(), GROUND - 0.02 + 0.2 * own());
    ink.scale(1, 0.36);
    ink.rotate(own() * Math.PI * 2);
    petal(ink, ring, -0.06);
    ink.restore();
  }
  return lying.length;
}
