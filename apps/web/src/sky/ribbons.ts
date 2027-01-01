import { AWAY_DAYS, dayOf, fullMoonsOf, type PrasadName, reachOf, type Sat, type SkyYear, turnedAt, turnedFor } from "@yogananda/core";
import { blank, seeded } from "../scenes/drawing.ts";
import { type Ink, inkOf, JOINS, MOON } from "./drawn.ts";
import type { Spot } from "./view.ts";

const WHOLE = 2 * Math.PI;
/** What an arc is of: another star, a sitting, or one that has come since somebody last looked. */
const [STAR, SITTING, FRESH] = [0, 1, 2];
/** So many other stars leave a trail while somebody sits, in a year with this many sittings, and never fewer or more than these. */
const TRAILS = { all: 2400, fewest: 4, most: 900 };
/** How bright those are at least, and while there are so few that each is most of the sky. */
const TRAILS_SHINE = { least: 0.15, most: 0.62, few: 7 };
/** How finely an arc is bent, in radians. */
const BENDS = 0.05;
/** The trails of other stars lie from here to there, and thin out toward the end. */
const [TRAILS_FROM, TRAILS_OVER, THINNED] = [0.16, 1.32, 1.55];

/** Numbers for the graphics card: what each point is, its color, and how it is drawn, as programs.ts has them. */
export interface Ribbons {
  at: Float32Array<ArrayBuffer>;
  ink: Float32Array<ArrayBuffer>;
  how: Float32Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
}

class Weaving {
  private readonly at: number[] = [];
  private readonly ink: number[] = [];
  private readonly how: number[] = [];
  private readonly index: number[] = [];

  ribbon(out: number, from: number, long: number, [r, g, b]: Ink, light: number, wide: number, nth: number, kind: number, lifted = 0): void {
    const steps = Math.max(3, Math.ceil(long / BENDS));
    const begin = this.at.length / 4;
    for (let i = 0; i <= steps; i += 1)
      for (const side of [-1, 1]) {
        this.at.push(out, from + (long * i) / steps, side, i / steps);
        this.ink.push(r / 255, g / 255, b / 255, light);
        this.how.push(wide, nth, kind, lifted);
        if (i === steps || side > 0) continue;
        const k = begin + i * 2;
        this.index.push(k, k + 1, k + 3, k, k + 3, k + 2);
      }
  }

  done(): Ribbons {
    return { at: new Float32Array(this.at), ink: new Float32Array(this.ink), how: new Float32Array(this.how), index: new Uint32Array(this.index) };
  }
}

/** A year as ribbons: each sitting in the order they were sat, a few other stars that turned as long, and a ring for each full moon. */
export function ribbonsOf({ from, days, sats }: SkyYear, fresh: ReadonlySet<number> = new Set()): Ribbons {
  const [weaving, roll] = [new Weaving(), seeded(41)];
  const gap = 0.8 / Math.max(45, days);
  const light = Math.max(0.36, Math.min(1, gap * 308));
  const trails = Math.round(Math.max(TRAILS.fewest, Math.min(TRAILS.most, TRAILS.all / Math.max(1, sats.length))));
  const shine = Math.max(TRAILS_SHINE.least, TRAILS_SHINE.most * Math.min(1, TRAILS_SHINE.few / Math.max(1, sats.length)) ** 0.8);
  for (const day of fullMoonsOf(from, days)) weaving.ribbon(reachOf(day, days), 0, WHOLE, MOON, 0.07, 0.0012, -9, STAR);
  sats.forEach((sat, nth) => {
    const long = turnedFor(sat.minutes) * WHOLE;
    weaving.ribbon(reachOf(dayOf(sat) - from, days), turnedAt(sat) * WHOLE, long, inkOf(sat), 0.95 * light, Math.max(0.0019, gap * 0.72), nth, fresh.has(sat.at) ? FRESH : SITTING, 0.012 * (roll() - 0.5));
    for (let i = 0; i < trails; i += 1) {
      const out = TRAILS_FROM + TRAILS_OVER * roll() ** 0.8;
      weaving.ribbon(out, roll() * WHOLE, long, MOON, shine * (0.25 + roll() ** 3) * Math.min(1, (THINNED - out) * 1.5), 0.0011, nth, STAR, 0.16 * (roll() - 0.5) * out);
    }
  });
  return weaving.done();
}

/** A ring of light that goes out through the days while they are sung. It is a unit wide. */
export function ripple(): Ribbons {
  const weaving = new Weaving();
  /* Twice around, so that where it begins and ends isn't seen. */
  for (const from of [0, Math.PI]) weaving.ribbon(1, from, WHOLE, [255, 189, 97], 0.5, 0.011, -9, STAR);
  return weaving.done();
}

/** Where the light of a year's sittings has gathered, painted around the middle of a square that reaches 1.3 to each side. */
export function gathered({ from, days, sats }: SkyYear): HTMLCanvasElement {
  const side = 512;
  const canvas = blank(side, side);
  const pen = canvas.getContext("2d")!;
  pen.fillRect(0, 0, side, side);
  pen.translate(side / 2, side / 2);
  pen.scale(side / 2.6, side / 2.6);
  pen.globalCompositeOperation = "lighter";
  pen.lineCap = "round";
  /* A few sittings already have some, and a thousand don't drown in theirs. */
  const few = Math.max(1, Math.min(2.4, (90 / Math.max(1, sats.length)) ** 0.6));
  for (const [wide, light] of [[0.05, 0.03], [0.1, 0.02], [0.19, 0.013], [0.32, 0.007]] as const)
    for (const sat of sats) {
      const [r, g, b] = inkOf(sat);
      pen.strokeStyle = `rgb(${r} ${Math.round(g * 0.84)} ${Math.round(b * 0.62)} / ${light * few})`;
      pen.lineWidth = wide;
      pen.beginPath();
      const begins = turnedAt(sat) * WHOLE - WHOLE / 4;
      pen.arc(0, 0, reachOf(dayOf(sat) - from, days), begins, begins + turnedFor(sat.minutes) * WHOLE);
      pen.stroke();
    }
  return canvas;
}

/** Where an arc of a year is, this far along it. */
export function spotOf({ from, days }: Pick<SkyYear, "from" | "days">, sat: Sat, along = 1): Spot {
  const [turn, out] = [(turnedAt(sat) + turnedFor(sat.minutes) * along) * WHOLE, reachOf(dayOf(sat) - from, days)];
  return [Math.sin(turn) * out, Math.cos(turn) * out, 0.035 * Math.sin(turn * 2 + out * 3) * out];
}

/** Single lights for the graphics card: where each is and how wide, its color, and whether it has rays and goes round with the year. */
export interface Lights {
  at: Float32Array<ArrayBuffer>;
  ink: Float32Array<ArrayBuffer>;
  how: Float32Array<ArrayBuffer>;
}
type Light = [spot: Spot, wide: number, ink: [r: number, g: number, b: number, strong: number], rays: number];
export const lightsOf = (all: Light[], turns = true): Lights => ({
  at: new Float32Array(all.flatMap(([spot, wide]) => [...spot, wide])),
  ink: new Float32Array(all.flatMap(([, , ink]) => ink)),
  how: new Float32Array(all.flatMap(([, , , rays]) => [rays, turns ? 1 : 0])),
});

/** What came back from a sitting shines at the end of its arc, in a color of its own. */
const JEWELS: Record<PrasadName, [r: number, g: number, b: number]> = { mustard: [1, 0.86, 0.3], grain: [1, 0.72, 0.25], ring: [1, 0.8, 0.45], sprig: [0.72, 0.86, 0.5], oil: [1, 0.55, 0.16], kites: [1, 0.42, 0.2], berry: [1, 0.2, 0.18] };
const DOTS = 22;

/** The lights of a year: a star where something was written, with dots from one to the next if they are near each other, and what came back. */
export function jewelsOf(year: SkyYear, brought: ReadonlyMap<number, PrasadName>): Lights {
  const all: Light[] = [];
  const written = year.sats.filter(({ words }) => words);
  written.forEach((sat, i) => {
    const spot = spotOf(year, sat);
    all.push([spot, 0.075, [1, 0.98, 0.92, 0.75], 0.55]);
    const next = written[i + 1] && spotOf(year, written[i + 1]!);
    if (!next || Math.hypot(...spot.map((at, j) => at - next[j]!)) > JOINS) return;
    for (let dot = 1; dot < DOTS; dot += 1) all.push([spot.map((at, j) => at + ((next[j]! - at) * dot) / DOTS) as Spot, 0.006, [1, 0.96, 0.86, 0.32], 0]);
  });
  for (const sat of year.sats) {
    const what = brought.get(sat.at);
    if (what) all.push([spotOf(year, sat), 0.11, [...JEWELS[what], 0.85], 0.9]);
  }
  return lightsOf(all);
}

/** How far out the dark lies that somebody left when they were away for long, and came back from. A comet goes through it. */
export function darkOf({ from, days, sats }: SkyYear): number | undefined {
  let [widest, dark]: [number, number | undefined] = [AWAY_DAYS - 1, undefined];
  for (let i = 1; i < sats.length; i += 1) {
    const [before, after] = [dayOf(sats[i - 1]!) - from, dayOf(sats[i]!) - from];
    if (after - before > widest) [widest, dark] = [after - before, (reachOf(before, days) + reachOf(after, days)) / 2];
  }
  return dark;
}
