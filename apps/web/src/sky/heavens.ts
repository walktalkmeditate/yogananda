import { type PrasadName, reachOf, type SkyYear } from "@yogananda/core";
import { type Card, letGo, move, numbersOf, type Program, type Shape, shapeOf, Sheet, textureOf } from "./gl.ts";
import { folds, outline, SIDE } from "./person.ts";
import { type Programs, programsOn } from "./programs.ts";
import { darkOf, gathered, jewelsOf, type Lights, lightsOf, type Ribbons, ribbonsOf, ripple } from "./ribbons.ts";
import { type Beside, besideOf, type Eye, type Spot, turnedAs, type View } from "./view.ts";
import { LENS, PERSON, RING, ROUND, YEAR } from "./worlds.ts";

/** How the sky is just now. */
export interface Now {
  eye: Eye;
  /** How far the eye is on its way, without an end, and how far the sky has gone round by itself, in radians. */
  far: number;
  turned: number;
  /** In seconds. In a still picture it stands. */
  time: number;
  /** Which year is in the middle. Between two whole numbers one is on its way there. */
  at: number;
  front: number;
  /** Which of its sittings is chosen, if any, and how golden the new ones are. */
  chosen: number | undefined;
  fresh: number;
  /** How far out it has grown. */
  whole: number;
  /** How loud a year is sung, 0 to 1, which of its sittings is heard, and how far out its day lies. */
  sings: number;
  nth: number;
  out: number;
  isStill: boolean;
}

/** What draws the sky. Without the graphics card it is only a year on paper. */
export interface Drawing {
  years(years: SkyYear[], fresh: ReadonlySet<number>, brought: ReadonlyMap<number, PrasadName>): void;
  fit(view: View, ratio: number): void;
  draw(now: Now): void;
  readonly isGone: boolean;
}

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (from: number, to: number, how: number): number => from + (to - from) * how;

const MIDDLE: Spot = [0, 0, 0];
/** What is chosen when nothing is. No arc has this number, not even those that aren't of a sitting. */
const NONE = -99;
/** A year that is whole has grown further than it reaches. */
export const ALL = 9;
/** The light of a year lies in this many sheets, so that it is deep. */
const MISTS = [-0.05, 0.015, 0.07];
/** So many of the largest galaxies glow. */
const GLOWING = 5200;
/** Galaxies are kept in 10,000ths of a unit, and how bright they are in 100ths. */
const [PLACES, BRIGHTS] = [1e4, 100];
/** How many lights the comet's tail has, how far it reaches back, in radians, and how fast it goes, in radians a second. */
const COMET = { many: 90, long: 0.62, pace: 0.055 };
/** Dust that everything moves through. It is the same at every size, over so many powers of e. */
const DUST = { many: 900, span: 3.2 };

interface Drawn {
  key: string;
  ribbons: Shape;
  mist: WebGLTexture;
  jewels: Shape;
  dark: number | undefined;
}

/** The sky as the graphics card draws it, from the outside in: a year, the eye in its middle, whoever sits in the star of that, and the years in their heart. */
export class Heavens implements Drawing {
  private readonly gl: Card;
  private readonly use_: Programs;
  private readonly sheet: Sheet | undefined;
  private readonly window: Shape;
  private readonly square: Shape;
  private readonly ripple: Shape;
  private readonly person: [outline: WebGLTexture, folds: WebGLTexture];
  private readonly comet: Shape;
  private readonly dust: Shape;
  private readonly motes: [x: number, y: number, z: number, along: number, bright: number][];
  private readonly afar: Shape;
  private cosmos: { shape: Shape; since: number } | undefined;
  private readonly drawn = new Map<number, Drawn>();
  private all: SkyYear[] = [];
  private fresh: ReadonlySet<number> = new Set();
  private brought: ReadonlyMap<number, PrasadName> = new Map();
  /** In the canvas's own points: its size, and how far over its middle the star is. */
  private size = { wide: 1, high: 1, over: 0, half: 1, ratio: 1 };
  private now: Now | undefined;

  /** Nothing comes of it where there is no graphics card. */
  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("There is no graphics card to draw the sky with");
    this.gl = gl;
    this.use_ = programsOn(gl);
    this.sheet = Sheet.isPossible(gl) ? new Sheet(gl) : undefined;
    this.window = shapeOf(gl, [[new Float32Array([-1, -1, 3, -1, -1, 3]), 2]]);
    this.square = shapeOf(gl, [[new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2]]);
    this.ripple = this.woven(ripple());
    this.person = [numbersOf(gl, SIDE, outline()), textureOf(gl, folds())];
    const tail = Array.from({ length: COMET.many }, (_, i) => i / COMET.many);
    this.comet = this.lit({
      at: new Float32Array(COMET.many * 4),
      ink: new Float32Array(tail.flatMap((t, i) => [1, mix(0.95, 0.72, t), mix(0.82, 0.42, t), i ? 0.3 * (1 - t) ** 1.7 : 1])),
      how: new Float32Array(tail.flatMap((_, i) => [i ? 0 : 0.4, 1])),
    });
    this.dust = this.lit({ at: new Float32Array(DUST.many * 4), ink: new Float32Array(DUST.many * 4), how: new Float32Array(DUST.many * 2) });
    this.motes = Array.from({ length: DUST.many }, (_, i) => {
      const [u, v, along, bright] = [0.754877666, 0.569840296, 0.3819660113, 0.2360679775].map((step) => (i * step + 0.5) % 1) as [number, number, number, number];
      const [z, turn] = [2 * u - 1, v * 2 * Math.PI];
      const flat = Math.sqrt(1 - z * z);
      return [Math.cos(turn) * flat, Math.sin(turn) * flat, z, along, bright];
    });
    this.afar = this.lit({ at: new Float32Array(AFAR * 4), ink: new Float32Array(AFAR * 4), how: new Float32Array(AFAR * 2) });
  }

  get isGone(): boolean {
    return this.gl.isContextLost();
  }

  private woven({ at, ink, how, index }: Ribbons): Shape {
    return shapeOf(this.gl, [[at, 4], [ink, 4], [how, 4]], index);
  }
  private lit({ at, ink, how }: Lights): Shape {
    return shapeOf(this.gl, [[at, 4, true], [ink, 4, true], [how, 2]]);
  }

  years(years: SkyYear[], fresh: ReadonlySet<number>, brought: ReadonlyMap<number, PrasadName>): void {
    [this.all, this.fresh, this.brought] = [years, fresh, brought];
    for (const [i, one] of this.drawn) if (i >= years.length) this.forget(i, one);
  }

  private forget(i: number, { ribbons, jewels, mist }: Drawn): void {
    for (const shape of [ribbons, jewels]) letGo(this.gl, shape);
    this.gl.deleteTexture(mist);
    this.drawn.delete(i);
  }

  /** The galaxies come after everything else, four numbers for each. */
  galaxies(numbers: Int16Array<ArrayBuffer>): void {
    const many = numbers.length / 4;
    const [places, brights] = [new Float32Array(many * 3), new Float32Array(many)];
    for (let i = 0; i < many; i += 1) {
      for (let part = 0; part < 3; part += 1) places[i * 3 + part] = numbers[i * 4 + part]! / PLACES;
      brights[i] = numbers[i * 4 + 3]! / BRIGHTS;
    }
    this.cosmos = { shape: shapeOf(this.gl, [[places, 3], [brights, 1]]), since: performance.now() };
  }

  fit({ wide, high, y }: View, ratio: number): void {
    const { canvas } = this;
    canvas.width = Math.round(wide * ratio);
    canvas.height = Math.round(high * ratio);
    this.size = { wide: canvas.width, high: canvas.height, over: Math.round((high / 2 - y) * ratio), half: Math.min(canvas.width, canvas.height) / 2, ratio };
    this.sheet?.fit(canvas.width, canvas.height);
  }

  /** A year made ready for the graphics card. It is made again only when something in it has changed. */
  private yearAt(i: number, mayMake: boolean): Drawn | undefined {
    const year = this.all[i]!;
    const isIn = new Set(year.sats.map(({ at }) => at));
    const key = [year.from, year.days, ...year.sats.map(({ at, minutes, words }) => `${at} ${minutes} ${words ? 1 : 0}`), ...[...this.fresh].filter((at) => isIn.has(at)), ...[...this.brought].filter(([at]) => isIn.has(at)).flat()].join("|");
    const before = this.drawn.get(i);
    if (before?.key === key || !mayMake) return before;
    if (before) this.forget(i, before);
    const made: Drawn = { key, ribbons: this.woven(ribbonsOf(year, this.fresh)), mist: textureOf(this.gl, gathered(year)), jewels: this.lit(jewelsOf(year, this.brought)), dark: darkOf(year) };
    this.drawn.set(i, made);
    return made;
  }

  private use({ program, at }: Program, away: number, shown: number, more: Record<string, number | Spot> = {}): void {
    const { gl, size, now } = this;
    gl.useProgram(program);
    const number = (name: string, value: number): void => gl.uniform1f(at.get(name) ?? null, value);
    gl.uniformMatrix3fv(at.get("uTurn") ?? null, false, turnedAs(now!.eye));
    gl.uniform2f(at.get("uView") ?? null, size.wide / 2 / size.half, (size.high / 2 + size.over) / size.half);
    gl.uniform2f(at.get("uHalf") ?? null, size.wide / 2, size.high / 2 + size.over);
    number("uFar", away);
    number("uTime", now!.time);
    number("uPx", size.half);
    number("uShown", shown);
    number("uUnit", away / (LENS * size.half));
    for (const [name, value] of Object.entries(more)) {
      if (typeof value === "number") number(name, value);
      else gl.uniform3f(at.get(name) ?? null, ...value);
    }
  }
  private with({ at }: Program, name: string, unit: number, texture: WebGLTexture): void {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(at.get(name) ?? null, unit);
  }
  private put({ vao, many, isIndexed }: Shape, kind: number, count = many): void {
    const { gl } = this;
    gl.bindVertexArray(vao);
    if (isIndexed) gl.drawElements(kind, count, gl.UNSIGNED_INT, 0);
    else gl.drawArrays(kind, 0, count);
  }
  /** Light adds itself to what is there, and some things hide it. */
  private adds(): void {
    const { gl } = this;
    gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
  }
  private covers(): void {
    const { gl } = this;
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
  }

  draw(now: Now): void {
    const { gl, sheet, size, use_ } = this;
    if (gl.isContextLost()) return;
    this.now = now;
    sheet?.begin();
    gl.viewport(0, 0, size.wide, size.high + 2 * size.over);
    gl.enable(gl.BLEND);
    gl.clearColor(0.016, 0.014, 0.013, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    for (const round of [1, 0]) {
      const away = now.eye.away * Math.exp(-round * ROUND);
      if (away > 0.1) this.drawCosmos(away * YEAR, 0.62 * smooth(0.12, 0.7, away));
      this.drawYears(away);
      if (away > 0.02 && away < 30) {
        this.covers();
        this.use(use_.eye, away / RING, away < 0.16 ? 1 : 1 - smooth(14, 30, away), { uBlue: smooth(0.088, 0.2, away) });
        this.put(this.window, gl.TRIANGLES);
      }
      if (round === 0 && away < 12) this.drawCosmos(away / PERSON, 0);
    }
    if (!now.isStill) this.drawDust();
    if (!sheet) return;
    sheet.end();
    gl.viewport(0, 0, size.wide, size.high);
    gl.disable(gl.BLEND);
    this.use(use_.whole, 1, 1);
    this.with(use_.whole, "uLight", 0, sheet.light);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform2f(use_.whole.at.get("uSheet") ?? null, size.wide, size.high);
    this.put(this.window, gl.TRIANGLES);
  }

  /** All galaxies, and whoever holds them. `away` is how far the eye is from the heart, and `sky` how much of them is seen from within a year. */
  private drawCosmos(away: number, sky: number): void {
    const { gl, use_, cosmos, size } = this;
    const [star, white, body] = [smooth(9.6, 12.4, away), smooth(4.6, 8.5, away), smooth(0.95, 2.1, away)];
    const come = cosmos ? (this.now!.isStill ? 1 : smooth(0, 1800, performance.now() - cosmos.since)) : 0;
    const there = come * mix(sky, 1, smooth(0.01, 0.25, away)) * (1 - smooth(4.4, 7.5, away));
    if (cosmos && there > 0.003) {
      const [large, clip] = [mix(0.0019, 0.0036, smooth(0.015, 1.2, away)), smooth(0.95, 2.3, away)];
      const shown = there * mix(0.85, 1, smooth(0.05, 1.5, away));
      const most = 2 + (size.ratio / 2) * mix(6, 74, smooth(0.006, 0.09, away));
      this.adds();
      const glow = smooth(0.04, 0.2, away);
      if (glow) {
        this.use(use_.galaxies, away, shown * glow, { uSize: large * 11, uHalo: 0.036, uClip: clip, uMost: most });
        this.with(use_.galaxies, "uOutline", 0, this.person[0]);
        this.put(cosmos.shape, gl.POINTS, GLOWING);
      }
      this.use(use_.galaxies, away, shown, { uSize: large, uHalo: 0, uClip: clip, uMost: most });
      this.with(use_.galaxies, "uOutline", 0, this.person[0]);
      this.put(cosmos.shape, gl.POINTS);
    }
    const heart = body > 0 ? smooth(0.4, 1.6, away) * (1 - smooth(4.6, 8, away)) : smooth(0.03, 0.3, away);
    if (!body && !heart) return;
    this.covers();
    this.use(use_.person, away, 1, { uSeen: body, uHeart: heart, uWhite: white, uStar: star });
    this.with(use_.person, "uOutline", 0, this.person[0]);
    this.with(use_.person, "uFolds", 1, this.person[1]);
    this.put(this.window, gl.TRIANGLES);
  }

  /** All the years, as far as they are seen from here. */
  private drawYears(away: number): void {
    const { gl, all, now } = this;
    const near = (1 - smooth(26, 60, away)) * smooth(0.13, 0.42, away);
    const { at, front } = now!;
    const beside = all.map((_, i) => besideOf(i - at));
    if (near > 0.003) {
      const others = near * smooth(1.6, 4, away);
      let mayMake = true;
      /* The one in front is made first, and then one more in each picture. A still sky may have no next one. */
      for (const i of all.map((_, i) => i).sort((a, b) => Math.abs(a - front) - Math.abs(b - front))) {
        const place = beside[i]!;
        /* One that leaves the middle, or comes there, is seen on its way. */
        const shown = place.shown * mix(others, near, smooth(3.6, 0, Math.hypot(place.x, place.y)));
        if (shown < 0.003) continue;
        const before = this.drawn.get(i);
        const year = this.yearAt(i, mayMake || i === front);
        if (year !== before) mayMake = now!.isStill;
        if (year) this.drawYear(year, place, away, shown, i === front);
      }
    }
    const small = Math.max(near * smooth(3, 12, away) * 0.8, smooth(7, 40, away) * (1 - smooth(200, 700, away)));
    if (small < 0.003 || !all.length) return;
    /* From farther away the light in the middle of each runs together. */
    const shown = beside.map((one, i) => ({ ...one, i })).filter((one) => one.shown > 0).slice(0, AFAR);
    const lights = lightsOf(shown.map(({ x, y, z, i, size, shown: how }) => [[x, y, z], 2.4 * size, i === front ? [1, 0.82, 0.56, how] : [1, 0.74, 0.46, 0.8 * how], 0]), false);
    move(gl, this.afar, 0, lights.at);
    move(gl, this.afar, 1, lights.ink);
    this.adds();
    this.use(this.use_.lights, away, small, { uTurned: 0, uScale: 1, uPlace: MIDDLE });
    this.put(this.afar, gl.POINTS, shown.length);
  }

  private drawYear({ ribbons, mist, jewels, dark }: Drawn, { x, y, z, size }: Beside, away: number, shown: number, isFront: boolean): void {
    const { gl, use_ } = this;
    const now = this.now!;
    const [place, turned, whole] = [[x, y, z] as Spot, now.turned * (isFront ? 1 : 1.7), isFront ? now.whole : ALL];
    const how = { uPlace: place, uScale: size, uTurned: turned, uWhole: whole };
    const sings = isFront ? now.sings : 0;
    this.adds();
    const light = shown * mix(0.33, 0.7, smooth(4, 14, away)) * (1 - 0.4 * sings) * (isFront && now.chosen !== undefined ? 0.45 : 1);
    for (const high of MISTS) {
      this.use(use_.mist, away, light, { ...how, uHigh: high });
      this.with(use_.mist, "uMist", 0, mist);
      this.put(this.square, gl.TRIANGLE_STRIP);
    }
    this.use(use_.arcs, away, shown, { ...how, uChosen: (isFront ? now.chosen : undefined) ?? NONE, uFresh: now.fresh, uNow: now.nth, uSings: sings });
    this.put(ribbons, gl.TRIANGLES);
    if (sings > 0.01 && now.out > 0) {
      this.use(use_.arcs, away, shown * sings * 0.9, { uPlace: place, uScale: size * now.out, uTurned: 0, uWhole: ALL, uChosen: NONE, uFresh: 0, uNow: 0, uSings: 0 });
      this.put(this.ripple, gl.TRIANGLES);
    }
    if (away > 12 || whole < 1) return;
    const shines = now.isStill ? 1 : 0.72 + 0.28 * Math.sin(now.time * 1.3);
    this.use(use_.lights, away, shown * shines, how);
    if (jewels.many) this.put(jewels, gl.POINTS);
    if (!dark || !isFront) return;
    this.moveComet(dark);
    this.use(use_.lights, away, shown, how);
    this.put(this.comet, gl.POINTS);
  }

  private moveComet(out: number): void {
    const turn = this.now!.time * COMET.pace;
    const spots = Array.from({ length: COMET.many }, (_, i) => {
      const t = i / COMET.many;
      const [back, far] = [turn - t * COMET.long, out + 0.05 * t * t];
      const off = far + 0.028 * Math.sin(back * 2);
      return [Math.sin(back) * off, Math.cos(back) * off, 0.02 * Math.sin(back * 3), i ? 0.035 + 0.06 * t : 0.09];
    });
    move(this.gl, this.comet, 0, new Float32Array(spots.flat()));
  }

  private drawDust(): void {
    const { gl } = this;
    const { far, eye } = this.now!;
    const away = eye.away * YEAR;
    const strong = 0.5 * (1 - smooth(2.2, 3.1, away)) + 0.5 * smooth(9, 30, away);
    if (strong < 0.01) return;
    const [spots, inks] = [new Float32Array(DUST.many * 4), new Float32Array(DUST.many * 4)];
    this.motes.forEach(([x, y, z, begins, bright], i) => {
      const along = (((begins - far / DUST.span) % 1) + 1) % 1;
      const out = Math.exp((along - 0.72) * DUST.span);
      spots.set([x * out, y * out, z * out, 0.012 * out * (0.5 + bright)], i * 4);
      inks.set([1, 0.9, 0.76, strong * (0.2 + 0.8 * bright * bright) * smooth(0, 0.2, along) * smooth(1, 0.8, along)], i * 4);
    });
    move(gl, this.dust, 0, spots);
    move(gl, this.dust, 1, inks);
    this.adds();
    this.use(this.use_.lights, 1, 1, { uTurned: 0, uScale: 1, uPlace: MIDDLE });
    this.put(this.dust, gl.POINTS);
  }
}
/** As many years as are ever seen at once. */
const AFAR = 13;

/** What a day's ring is, for the song. */
export const outOf = (day: number, { days }: SkyYear): number => reachOf(day, days);
