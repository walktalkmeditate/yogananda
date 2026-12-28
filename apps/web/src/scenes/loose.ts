import { type Embers, type Flakes, Petals, type Point, type Smoke } from "@yogananda/core";
import { link } from "./gl.ts";

/** A thread of smoke, how wide it spreads, and how dense it is. */
export interface Thread {
  smoke: Smoke;
  wide: number;
  dense: number;
}

export interface LooseThings {
  threads: Thread[];
  flakes?: Flakes;
  embers?: Embers;
  petals: Petals;
}

export interface Light {
  day: number;
  /** Where the nearest fire is, in window heights from the section's corner, and how far its light carries. */
  fire: Point;
  carries: number;
  /** How bright that fire is, 0 to 1. */
  glow: number;
  /** The top of the ledge, in window heights. Snow settles there and doesn't fall across the words. */
  ledge: number;
  /** Everything loose fades with the altar as it is scrolled away. */
  shown: number;
}

const SILVER = "vec3(1.0, 0.985, 0.955)";
const FLAME = "vec3(1.0, 0.56, 0.17)";
const PLACE = "gl_Position = vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, 0.0, 1.0);";

const RIBBON = {
  floats: 5,
  vertex: `attribute vec4 at; attribute vec4 look; uniform vec2 uSize; varying vec3 v;
    void main() { v = vec3(at.z, at.w, look.x); ${PLACE} }`,
  fragment: `precision mediump float; uniform float uTone; varying vec3 v;
    void main() {
      float soft = 1.0 - v.x * v.x;
      float a = v.y * soft * soft;
      gl_FragColor = vec4((${SILVER} * uTone + ${FLAME} * v.z) * a, a);
    }`,
};

const SPECK = {
  floats: 8,
  vertex: `attribute vec4 at; attribute vec4 look; uniform vec2 uSize; varying vec4 v; varying float solid;
    void main() { v = look; solid = at.w; gl_PointSize = at.z; ${PLACE} }`,
  fragment: `precision mediump float; varying vec4 v; varying float solid;
    void main() {
      vec2 d = (gl_PointCoord - 0.5) * 2.0;
      float a;
      if (v.z > 0.0) {
        float c = cos(v.z); float s = sin(v.z);
        d = vec2(c * d.x - s * d.y, (s * d.x + c * d.y) / (0.3 + 0.45 * abs(cos(v.z * 1.7))));
        a = smoothstep(1.0, 0.72, length(d));
      } else a = smoothstep(1.0, 0.12, length(d));
      a *= solid;
      gl_FragColor = vec4((${SILVER} * v.x + ${FLAME} * v.y) * a, a * v.w);
    }`,
};

type Kind = typeof RIBBON;

/** Draws what drifts through a scene over the scene itself. */
export function looseDrawer(gl: WebGLRenderingContext): (things: LooseThings, light: Light, unit: number) => void {
  const buffer = gl.createBuffer();
  const make = ({ vertex, fragment, floats }: Kind) => {
    const program = link(gl, fragment, vertex, ["at", "look"]);
    return { program, floats, size: gl.getUniformLocation(program, "uSize"), tone: gl.getUniformLocation(program, "uTone") };
  };
  const [ribbon, speck] = [make(RIBBON), make(SPECK)];

  const send = (kind: typeof ribbon, values: number[], mode: number) => {
    if (!values.length) return;
    gl.useProgram(kind.program);
    gl.uniform2f(kind.size, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STREAM_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, kind.floats * 4, 0);
    gl.vertexAttribPointer(1, kind.floats - 4, gl.FLOAT, false, kind.floats * 4, 16);
    gl.drawArrays(mode, 0, values.length / kind.floats);
  };

  return ({ threads, flakes, embers, petals }, { day, fire, carries, glow, ledge, shown }, unit) => {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const warmth = (x: number, y: number) => glow * Math.exp(-Math.hypot(x - fire[0], y - fire[1]) / carries);

    for (const { smoke, wide, dense } of threads) {
      const { points } = smoke;
      const values: number[] = [];
      points.forEach((puff, i) => {
        const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
        const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const half = wide * (0.0021 + 0.0056 * puff.age ** 0.9);
        const [nx, ny] = [(-(b.y - a.y) / long) * half, ((b.x - a.x) / long) * half];
        /* A ribbon folds over itself at a sharp bend, so it fades there, as real smoke breaks. */
        const bend = ((puff.x - a.x) * (b.x - puff.x) + (puff.y - a.y) * (b.y - puff.y)) / (Math.hypot(puff.x - a.x, puff.y - a.y) * Math.hypot(b.x - puff.x, b.y - puff.y) || 1);
        const whole = i && i < points.length - 1 ? Math.max(0, bend) ** 2 : 0;
        const solid = whole * Math.min(0.85, (smoke.thickness(i) * dense) / (1 + puff.age * 0.62)) * shown;
        const lit = warmth(puff.x, puff.y) * 0.5;
        for (const side of [-1, 1]) values.push((puff.x + nx * side) * unit, (puff.y + ny * side) * unit, side, solid, lit);
      });
      gl.useProgram(ribbon.program);
      gl.uniform1f(ribbon.tone, 0.36 + 0.62 * day);
      send(ribbon, values, gl.TRIANGLE_STRIP);
    }

    const specks: number[] = [];
    for (const { x, y, near } of flakes?.all ?? []) {
      if (y > ledge) continue;
      const size = unit * (0.0046 + 0.0165 * near * near);
      specks.push(x * unit, y * unit, size, (0.5 + 0.4 * (1 - near)) * shown, 0.16 + 0.82 * day, warmth(x, y) * 1.3, 0, 1);
    }
    for (const { x, y, age, lasts } of embers?.all ?? []) {
      const left = 1 - age / lasts;
      specks.push(x * unit, y * unit, unit * (0.004 + 0.004 * left), Math.min(1, left * 1.8) * shown, 0.12 * left * left, 1.5 * left, 0, 0);
    }
    for (const petal of petals.all) {
      const lit = warmth(petal.x, petal.y);
      specks.push(petal.x * unit, petal.y * unit, unit * 0.0125, Petals.fade(petal) * shown, 0.1 + 0.68 * day, lit * 0.9, (petal.turn % 6.28) + 6.29, 1);
    }
    send(speck, specks, gl.POINTS);
    gl.disableVertexAttribArray(1);
    gl.disable(gl.BLEND);
  };
}
