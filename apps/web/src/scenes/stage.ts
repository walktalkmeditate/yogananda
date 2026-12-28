import { type Afloat, lightAt, moonPhase, OFFERED_AT_MOST } from "@yogananda/core";
import { keepDetail } from "./detail.ts";
import { FINGER, placeGlints } from "./places.ts";
import finish from "./shader/altar.glsl?raw";
import eye from "./shader/eye.glsl?raw";
import prelude from "./shader/prelude.glsl?raw";
import shrine from "./shader/shrine.glsl?raw";

type Values = number | number[] | Float32Array;

/** A place in a scene, in its own units. */
export type Spot = [x: number, y: number];

/** What a scene needs to know about the window, in its own units. */
export interface View {
  /** A phone held upright shows less of the scene. */
  portrait: boolean;
  /** How far down the ledge is. */
  ledge: number;
  /** On an altar that holds several, how far along the ledge each lamp stands, from left to right. */
  lamps: number[];
}

interface Bake {
  name: string;
  fragment: string;
  width: number;
  height: number;
}

export interface Scene {
  /** GLSL that draws everything above the ledge, as `void view(vec2 q, inout float tone, inout vec3 fire)`. */
  view: string;
  /** GLSL with its own `main`, for a scene that isn't one picture on a ledge. */
  finish?: string;
  /** Array sizes the GLSL names in capitals. */
  sizes?: Record<string, number>;
  width: number;
  /** How far down the view the horizon sits, 0 to 1. */
  horizon(portrait: boolean): number;
  /** How large the scene is drawn for the shape of the view. */
  scale(aspect: number): number;
  textures?(): Record<string, HTMLCanvasElement>;
  /** Costly pictures the graphics card draws once, at the start. */
  bakes?: Bake[];
  uniforms?(time: number): Record<string, Values>;
  /** Where a lamp this visitor set out has got to, and how large it looks there. */
  offered(lamp: Afloat, view: View): [x: number, y: number, size: number];
  /** The places that have a story. */
  spots(time: number): Record<string, Spot>;
}

export interface Altar {
  section: HTMLElement;
  canvas: HTMLCanvasElement;
  picture: HTMLElement;
  lamp: HTMLElement;
  words: HTMLElement;
  spots: Map<string, HTMLElement>;
  /** Every picture on an altar that holds several, each with its own lamp. */
  icons?: { picture: HTMLElement; lamp: HTMLElement }[];
}

/** What the rest of the page tells a scene, asked for on every frame. */
export interface Telling {
  hour(): number;
  /** How far the lamp has been lit, 0 to 1. */
  lit(): number;
  /** The flame on its way between altars, in the window's own pixels. */
  carried(): { x: number; y: number; strength: number } | undefined;
  /** Two lamps with the same beat flicker together. */
  beat: number;
  feast(): boolean;
  /** The lamps this visitor has set out here. */
  offered(): Afloat[];
  /** How far the light has formed in the last altar's dark glass, 0 to 1. Other altars have none. */
  glass?(): number;
  /** On the altar that holds several, how far each lamp has been lit. */
  each?(): number[];
  /** Which of those pictures today's line belongs to. */
  today?(): number;
}

const VERTEX = "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }";
const OPENING_TIME = 40;
/** How long a newly set lamp takes to leave the ledge. */
const LEAVING_S = 3;
/** The carved frame's width, as a share of its picture's. The shader draws it at the same size. */
const FRAME = 0.105;

type Setter = (name: string, value: Values) => void;

export function link(gl: WebGLRenderingContext, fragment: string): WebGLProgram {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(shader) ?? "The scene's shader failed to compile");
    }
    return shader;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.bindAttribLocation(program, 0, "at");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(program) ?? "The scene's shader failed to link");
  }
  gl.useProgram(program);
  return program;
}

function smoothTexture(gl: WebGLRenderingContext, unit: number): WebGLTexture {
  const texture = gl.createTexture()!;
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return texture;
}

function bakeTexture(gl: WebGLRenderingContext, bake: Bake, unit: number): void {
  const program = link(gl, bake.fragment);
  gl.uniform2f(gl.getUniformLocation(program, "uSize"), bake.width, bake.height);
  const texture = smoothTexture(gl, unit);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, bake.width, bake.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.viewport(0, 0, bake.width, bake.height);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

/** Loads the scene onto the graphics card. Runs again if the browser takes the card back. */
function prepare(gl: WebGLRenderingContext, scene: Scene): Setter {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const drawings = Object.entries(scene.textures?.() ?? {});
  const bakes = scene.bakes ?? [];
  bakes.forEach((bake, i) => bakeTexture(gl, bake, drawings.length + i));

  const sizes = { OFFERED: OFFERED_AT_MOST, ...scene.sizes };
  const source = Object.entries(sizes).reduce(
    (text, [name, size]) => text.replaceAll(new RegExp(`\\b${name}\\b`, "g"), String(size)),
    [prelude, eye, shrine, scene.view, scene.finish ?? finish].join("\n"),
  );
  const program = link(gl, source);
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name) ?? null;
  };

  drawings.forEach(([name, image], unit) => {
    smoothTexture(gl, unit);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.uniform1i(place(name), unit);
  });
  bakes.forEach((bake, i) => gl.uniform1i(place(bake.name), drawings.length + i));

  return (name, value) => {
    if (typeof value === "number") gl.uniform1f(place(name), value);
    else if (value.length === 2) gl.uniform2fv(place(name), value);
    else gl.uniform4fv(place(name), value);
  };
}

interface Playing {
  /** Draws again now, for a visitor who asked for no motion. */
  refresh(): void;
  /** Builds the scene before it is first seen, so scrolling to it doesn't stutter. */
  warm(): void;
}

export function play(scene: Scene, altar: Altar, telling: Telling): Playing {
  const { canvas } = altar;
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return { refresh() {}, warm() {} };
  let set: Setter | undefined;
  let broken = false;

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let next = keepDetail();
  let detail = 1;
  let wind = 0;
  let breeze = 0;
  let lastX: number | undefined;
  let frame = 0;
  const began = performance.now();
  let previous = 0;
  let seen = false;

  const draw = (time: number) => {
    try {
      set ??= prepare(gl, scene);
    } catch (error) {
      broken = true;
      canvas.hidden = true;
      console.error(error);
      return;
    }
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio, 2) * detail;
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const inside = (element: HTMLElement) => {
      const r = element.getBoundingClientRect();
      return [r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top].map((v) => v * ratio);
    };
    const [left = 0, top = 0, right = 0, bottom = 0] = inside(altar.picture);
    const wickOf = (lamp: HTMLElement) => {
      const [l = 0, t = 0, r = 0, b = 0] = inside(lamp);
      return { x: (l + r) / 2, y: b - (b - t) * 0.24, size: (b - t) * 0.72 };
    };
    const wick = wickOf(altar.lamp);
    const [, wordsTop = 0] = inside(altar.words);
    const view = Math.min(box.height, innerHeight);
    const aspect = box.width / view;
    const unit = view * ratio * scene.scale(aspect);
    const portrait = aspect < 0.8;
    const horizon = view * ratio * scene.horizon(portrait);
    const light = lightAt(telling.hour());
    const carried = telling.carried();

    set("uSize", [width, height]);
    set("uTime", time);
    set("uUnit", unit);
    set("uHorizon", horizon);
    set("uLedge", wordsTop);
    set("uPicture", [left, top, right, bottom]);
    set("uFlame", [wick.x, wick.y]);
    set("uFlameSize", wick.size);
    if (altar.icons) {
      const lit = telling.each?.() ?? [];
      set("uPictures", altar.icons.flatMap(({ picture }) => inside(picture)));
      set("uWicks", altar.icons.flatMap(({ lamp }, i) => {
        const { x, y, size } = wickOf(lamp);
        return [x, y, size, lit[i] ?? 1];
      }));
      set("uToday", telling.today?.() ?? -1);
    }
    set("uGlass", telling.glass ? Math.max(0.001, telling.glass()) : 0);
    set("uWind", wind);
    set("uBeat", telling.beat);
    set("uLit", telling.lit());
    set("uAway", still.matches ? 0 : -box.top / view);
    set(
      "uCarried",
      carried
        ? [(carried.x - box.left) * ratio, (carried.y - box.top) * ratio, wick.size, carried.strength]
        : [0, 0, 1, 0],
    );
    set("uSun", light.sun);
    set("uDay", light.day);
    set("uStars", light.stars);
    set("uMist", light.mist);
    set("uLamps", light.lamps * telling.lit());
    set("uMoon", moonPhase(new Date()));
    set("uFeast", telling.feast() ? telling.lit() : 0);
    set("uWidth", scene.width);
    const offered = new Float32Array(OFFERED_AT_MOST * 4);
    const own = {
      x: scene.width - (width - wick.x) / unit,
      y: (wick.y - horizon) / unit,
      size: wick.size / unit / 1.6,
    };
    const wicks = (altar.icons ?? []).map(({ lamp }) => wickOf(lamp));
    const lowest = Math.max(...wicks.map(({ y }) => y));
    const around: View = {
      portrait,
      ledge: (wordsTop - horizon) / unit,
      lamps: wicks.filter(({ y }) => lowest - y < 2).map(({ x }) => scene.width - (width - x) / unit).sort((a, b) => a - b),
    };
    telling.offered().forEach((lamp, i) => {
      const [x, y, size] = scene.offered(lamp, around);
      const aboard = still.matches ? 0 : 1 - Math.min(1, lamp.age / LEAVING_S) ** 0.6;
      offered.set([x + (own.x - x) * aboard, y + (own.y - y) * aboard, size + (own.size - size) * aboard, 1], i * 4);
    });
    set("uOffered", offered);
    for (const [name, value] of Object.entries(scene.uniforms?.(time) ?? {})) set(name, value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const frame = (right - left) * FRAME;
    const picture = {
      left: (left - frame) / ratio,
      top: (top - frame) / ratio,
      right: (right + frame) / ratio,
      bottom: bottom / ratio,
    };
    const places = Object.entries(scene.spots(time)).filter(([name]) => altar.spots.has(name));
    const glints = places.map(([, [x, y]]) => ({
      x: (width - (scene.width - x) * unit) / ratio,
      y: (horizon + y * unit) / ratio,
    }));
    placeGlints(glints, picture, box.width).forEach((at, i) => {
      const button = altar.spots.get(places[i]![0])!;
      button.style.transform = `translate(${at.x - FINGER / 2}px, ${at.y - FINGER / 2}px)`;
      button.hidden = false;
    });
  };

  const step = (now: number) => {
    if (broken) return;
    frame = requestAnimationFrame(step);
    detail = next(now - previous);
    previous = now;
    breeze *= 0.93;
    wind += (breeze - wind) * 0.08;
    draw((now - began) / 1000 + OPENING_TIME);
  };

  const refresh = () => {
    cancelAnimationFrame(frame);
    if (broken || gl.isContextLost() || !seen) return;
    if (still.matches) draw(OPENING_TIME);
    else if (!document.hidden) frame = requestAnimationFrame(step);
  };
  const stir = (event: PointerEvent) => {
    if (lastX !== undefined) breeze = Math.max(-1.1, Math.min(1.1, breeze + (event.clientX - lastX) * 0.012));
    lastX = event.clientX;
  };

  new IntersectionObserver(([entry]) => {
    seen = entry?.isIntersecting ?? true;
    refresh();
  }).observe(canvas);
  const sizes = new ResizeObserver(() => still.matches && refresh());
  for (const part of [canvas, altar.picture, altar.lamp, altar.words]) sizes.observe(part);
  void document.fonts.ready.then(refresh);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    set = undefined;
    next = keepDetail();
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  still.addEventListener("change", refresh);
  addEventListener("pointermove", stir, { passive: true });

  return {
    refresh,
    warm() {
      if (!set && !broken && !gl.isContextLost()) draw(OPENING_TIME);
    },
  };
}
