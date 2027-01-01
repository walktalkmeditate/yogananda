import { dayOf, fullMoonsOf, hourOf, reachOf, type Sat, type SkyYear, turnedAt, turnedFor } from "@yogananda/core";
import { seeded } from "../scenes/drawing.ts";

export type Ink = [red: number, green: number, blue: number];
/** The light of the hour somebody sat in: starlight, the first of the sun, the day, and lamps in the evening. */
const INKS: [until: number, ink: Ink][] = [[4, [226, 224, 220]], [9, [255, 222, 196]], [16, [250, 244, 228]], [21.5, [255, 205, 158]], [24, [226, 224, 220]]];
/** A sitting at a master's own altar has the color of his flowers. */
const FLOWERS: Record<string, Ink> = { jesus: [204, 222, 150], babaji: [255, 128, 118], "lahiri-mahasaya": [255, 180, 66], "sri-yukteswar": [255, 253, 246], yogananda: [255, 120, 150] };
export const MOON: Ink = [226, 224, 220];
/** The sheet a year is drawn on goes this much further than its edge. The trails of the other stars thin out on the way there. */
export const SHEET = 1.7;
const THINS_FROM = 0.7;
/** So many stars leave a trail in a year, and no sitting has fewer or more than this. */
const TRAILS = { all: 2600, fewest: 7, most: 360 };
/** In pixels: days that lie closer together than this share their light, so that an arm of the year is never all white. */
const CROWDED = 1.3;
/** Two stars further apart than this, in radii, are not joined. */
export const JOINS = 0.75;
const WHOLE = 2 * Math.PI;
const TOP = -WHOLE / 4;

export const inkOf = (sat: Sat): Ink => FLOWERS[sat.by ?? ""] ?? INKS.find(([until]) => hourOf(sat) < until)![1];
const between = (least: number, most: number, one: number): number => Math.max(least, Math.min(most, one));
const mix = (from: number, to: number, how: number): number => from + (to - from) * how;

type Pen = CanvasRenderingContext2D;

function arc(pen: Pen, out: number, from: number, long: number, [red, green, blue]: Ink, strong: number, wide: number): void {
  pen.strokeStyle = `rgb(${red} ${green} ${blue} / ${strong})`;
  pen.lineWidth = wide;
  pen.beginPath();
  pen.arc(0, 0, out, from, from + long);
  pen.stroke();
}

/** A sitting that somebody wrote about is a star at the head of its arc. */
function starAt(pen: Pen, x: number, y: number, size: number): void {
  const light = pen.createRadialGradient(x, y, 0, x, y, size);
  light.addColorStop(0, "rgb(255 250 236 / 0.95)");
  light.addColorStop(0.16, "rgb(255 246 226 / 0.6)");
  light.addColorStop(1, "rgb(255 240 214 / 0)");
  pen.fillStyle = light;
  pen.fillRect(x - size, y - size, size * 2, size * 2);
  pen.fillStyle = "rgb(255 250 238 / 0.6)";
  pen.fillRect(x - size * 0.8, y - 0.35, size * 1.6, 0.7);
  pen.fillRect(x - 0.35, y - size * 0.8, 0.7, size * 1.6);
}

export const roundOf = (sat: Sat): number => turnedAt(sat) * WHOLE + TOP;
export const longOf = ({ minutes }: Sat): number => turnedFor(minutes) * WHOLE;

/**
 * Draws a year around the middle of `pen`, with its edge `edge` away.
 * While somebody sits, every star in the sky goes on by as much. So each sitting is one arc on the circle of its day, and a few faint trails all over the sky.
 */
export function drawYear(pen: Pen, { from, days, sats }: SkyYear, edge: number): void {
  const apart = (edge * 0.8) / Math.max(45, days);
  const gap = Math.max(0.9, apart);
  const shared = between(0.36, 1, apart / CROWDED);
  const wide = between(0.55, 2.3, gap * 0.62);
  const trails = Math.round(between(TRAILS.fewest, TRAILS.most, TRAILS.all / sats.length));
  /* The first ones leave a whole sky of trails. Later each adds only a few bright ones. */
  const few = mix(2, 6, Math.min(1, (sats.length - 1) / 40));
  const faint = between(0.34, 1.9, (300 / sats.length) ** 0.45) * Math.min(1, Math.sqrt(220 / trails));
  pen.save();
  pen.globalCompositeOperation = "lighter";
  pen.lineCap = "round";
  for (const day of fullMoonsOf(from, days)) arc(pen, reachOf(day, days) * edge, 0, WHOLE, MOON, 0.085, 0.8);
  for (const sat of sats) {
    const roll = seeded(Math.floor(sat.at / 1000) % 2 ** 31);
    const day = dayOf(sat) - from;
    const [out, round, long, ink] = [reachOf(day, days) * edge, roundOf(sat), longOf(sat), inkOf(sat)];
    const strong = shared * mix(0.95, 0.42, (days - day) / days) * (0.72 + 0.28 * roll());
    const [beside, further] = [(roll() - 0.5) * gap * 9, (roll() - 0.5) * gap * 14];
    for (let i = 0; i < trails; i++) {
      const [far, where, bright] = [Math.sqrt(mix(0.03, SHEET ** 2, roll())), roll() * WHOLE, roll()];
      const thin = Math.min(1, (SHEET - far) / (SHEET - THINS_FROM)) ** 2;
      arc(pen, far * edge, where, long, ink, (0.04 + 0.34 * bright ** few) * faint * thin, 0.5 + 0.6 * bright ** 3);
    }
    arc(pen, out, round, long, ink, strong * 0.13, wide * 4.2);
    arc(pen, out, round, long, ink, strong, wide);
    arc(pen, Math.max(1, out + beside), round, long, ink, strong * 0.26, wide * 0.7);
    arc(pen, Math.max(1, out + further), round, long, ink, strong * 0.15, wide * 0.6);
  }
  /* Each star is joined to the nearest of those that came before it. */
  const heads = sats.filter(({ words }) => words).map((sat): [number, number] => {
    const [out, head] = [reachOf(dayOf(sat) - from, days) * edge, roundOf(sat) + longOf(sat)];
    return [out * Math.cos(head), out * Math.sin(head)];
  });
  pen.strokeStyle = "rgb(236 232 222 / 0.24)";
  pen.lineWidth = 0.8;
  pen.beginPath();
  heads.forEach(([x, y], i) => {
    const near = heads.slice(0, i).map(([a, b]) => [a, b, Math.hypot(a - x, b - y)] as const).sort((a, b) => a[2] - b[2])[0];
    if (!near || near[2] > JOINS * edge) return;
    pen.moveTo(near[0], near[1]);
    pen.lineTo(x, y);
  });
  pen.stroke();
  for (const [x, y] of heads) starAt(pen, x, y, between(6, 13, edge * 0.046));
  pen.restore();
}

/** One sitting in the light of the lamps, over the others: the one that is touched, or has just come. `along` is how much of it is there yet. */
export function drawGold(pen: Pen, { from, days }: SkyYear, sat: Sat, edge: number, bright: number, along = 1): void {
  const [out, round, long] = [reachOf(dayOf(sat) - from, days) * edge, roundOf(sat), Math.max(0.02, longOf(sat)) * along];
  pen.save();
  pen.globalCompositeOperation = "lighter";
  pen.lineCap = "round";
  arc(pen, out, round, long, [255, 150, 60], 0.07 * bright, 13);
  arc(pen, out, round, long, [255, 150, 60], 0.16 * bright, 6);
  arc(pen, out, round, long, [255, 206, 128], 0.95 * bright, 2.4);
  pen.restore();
}

/** The star of the spiritual eye, which all of it goes round: a ring of gold, a field of blue, and the star. */
export function drawEye(pen: Pen, size: number): void {
  const around = pen.createRadialGradient(0, 0, size * 0.4, 0, 0, size * 3.4);
  around.addColorStop(0, "rgb(242 176 92 / 0.34)");
  around.addColorStop(1, "rgb(242 150 62 / 0)");
  pen.fillStyle = around;
  pen.fillRect(-size * 3.4, -size * 3.4, size * 6.8, size * 6.8);
  const field = pen.createRadialGradient(0, 0, 0, 0, 0, size);
  field.addColorStop(0, "#5f8df0");
  field.addColorStop(0.4, "#2649ad");
  field.addColorStop(1, "#0a1745");
  pen.fillStyle = field;
  pen.beginPath();
  pen.arc(0, 0, size, 0, WHOLE);
  pen.fill();
  arc(pen, size * 1.06, 0, WHOLE, [240, 194, 122], 1, size * 0.1);
  pen.save();
  pen.shadowColor = "#fff";
  pen.shadowBlur = size * 0.7;
  pen.fillStyle = "#fff";
  pen.beginPath();
  for (let i = 0; i < 10; i++) {
    const [out, at] = [size * (i % 2 ? 0.17 : 0.43), (i * WHOLE) / 10 + TOP];
    pen.lineTo(out * Math.cos(at), out * Math.sin(at));
  }
  pen.fill();
  pen.restore();
}
