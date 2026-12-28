import { lightAt, moonPhase } from "@yogananda/core";
import { keepDetail } from "./detail.ts";

type Values = number | number[] | Float32Array;

export interface Scene {
  fragment: string;
  /** How far down the view the horizon sits, 0 to 1. */
  horizon(portrait: boolean): number;
  /** How large the scene is drawn for the shape of the view. */
  scale(aspect: number): number;
  textures(): Record<string, HTMLCanvasElement>;
  uniforms(time: number): Record<string, Values>;
}

export interface Altar {
  canvas: HTMLCanvasElement;
  picture: HTMLElement;
  lamp: HTMLElement;
  words: HTMLElement;
}

const VERTEX = "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }";

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader) ?? "The scene's shader failed to compile");
  }
  return shader;
}

type Setter = (name: string, value: Values) => void;

/** Loads the scene onto the graphics card. Runs again if the browser takes the card back. */
function prepare(gl: WebGLRenderingContext, scene: Scene): Setter {
  const program = gl.createProgram()!;
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, scene.fragment));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "at");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);

  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name) ?? null;
  };

  Object.entries(scene.textures()).forEach(([name, image], unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.uniform1i(place(name), unit);
  });

  return (name, value) => {
    if (typeof value === "number") gl.uniform1f(place(name), value);
    else if (value.length === 2) gl.uniform2fv(place(name), value);
    else gl.uniform4fv(place(name), value);
  };
}

export function play(scene: Scene, altar: Altar, hour: () => number): () => void {
  const { canvas } = altar;
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) return () => {};
  let set = prepare(gl, scene);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let next = keepDetail();
  let detail = 1;
  let wind = 0;
  let breeze = 0;
  let lastX: number | undefined;
  let frame = 0;
  const began = performance.now();
  let previous = 0;
  let seen = true;

  const draw = (time: number) => {
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio, 2) * detail;
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    const inside = (element: HTMLElement) => {
      const r = element.getBoundingClientRect();
      return [r.left - box.left, r.top - box.top, r.right - box.left, r.bottom - box.top].map((v) => v * ratio);
    };
    const [left = 0, top = 0, right = 0, bottom = 0] = inside(altar.picture);
    const [lampLeft = 0, lampTop = 0, lampRight = 0, lampBottom = 0] = inside(altar.lamp);
    const [, wordsTop = 0] = inside(altar.words);
    const aspect = width / height;
    const light = lightAt(hour());

    set("uSize", [width, height]);
    set("uTime", time);
    set("uUnit", height * scene.scale(aspect));
    set("uHorizon", height * scene.horizon(aspect < 0.8));
    set("uLedge", wordsTop);
    set("uPicture", [left, top, right, bottom]);
    set("uFlame", [(lampLeft + lampRight) / 2, lampBottom - (lampBottom - lampTop) * 0.24]);
    set("uFlameSize", (lampBottom - lampTop) * 0.72);
    set("uWind", wind);
    set("uSun", light.sun);
    set("uDay", light.day);
    set("uStars", light.stars);
    set("uMist", light.mist);
    set("uLamps", light.lamps);
    set("uMoon", moonPhase(new Date()));
    for (const [name, value] of Object.entries(scene.uniforms(time))) set(name, value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const step = (now: number) => {
    frame = requestAnimationFrame(step);
    const took = now - previous;
    previous = now;
    detail = next(took);
    breeze *= 0.93;
    wind += (breeze - wind) * 0.08;
    draw((now - began) / 1000 + 40);
  };

  const refresh = () => {
    cancelAnimationFrame(frame);
    if (gl.isContextLost()) return;
    if (still.matches) draw(40);
    else if (seen && !document.hidden) frame = requestAnimationFrame(step);
  };
  const stir = (event: PointerEvent) => {
    if (lastX !== undefined) breeze = Math.max(-1.1, Math.min(1.1, breeze + (event.clientX - lastX) * 0.012));
    lastX = event.clientX;
  };

  const watcher = new IntersectionObserver(([entry]) => {
    seen = entry?.isIntersecting ?? true;
    refresh();
  });
  watcher.observe(canvas);
  const sizes = new ResizeObserver(() => still.matches && refresh());
  for (const part of [canvas, altar.picture, altar.lamp, altar.words]) sizes.observe(part);
  void document.fonts.ready.then(refresh);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    set = prepare(gl, scene);
    next = keepDetail();
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  still.addEventListener("change", refresh);
  addEventListener("pointermove", stir, { passive: true });
  refresh();

  return refresh;
}
