import {
  type Afloat,
  Embers,
  Flakes,
  Flame,
  Hanging,
  lightAt,
  moonPhase,
  OFFERED_AT_MOST,
  Petals,
  type Point,
  Shy,
  Smoke,
} from "@yogananda/core";
import { keepDetail } from "./detail.ts";
import { drawingsFor } from "./drawings.ts";
import { link, linkQuietly } from "./gl.ts";
import { type Life, meteor } from "./life.ts";
import { looseDrawer, type LooseThings } from "./loose.ts";
import { FINGER, placeGlints } from "./places.ts";
import { room } from "./room.ts";
import finish from "./shader/altar.glsl?raw";
import eye from "./shader/eye.glsl?raw";
import offeredLamps from "./shader/offered.glsl?raw";
import prelude from "./shader/prelude.glsl?raw";
import shrine from "./shader/shrine.glsl?raw";
import { MOON_SIZE, moonIn } from "./standing.ts";
import { type Box, type Framing, FRAME, type Layout, LIP, type Spot, type View, viewOf } from "./view.ts";

type Values = number | number[] | Float32Array;

interface Bake {
  name: string;
  fragment: string;
  width: number;
  height: number;
}

/** A lamp this visitor set out, as it is drawn just now. */
export interface Offered {
  x: number;
  y: number;
  size: number;
  /** Seconds since it was let go. */
  age: number;
}

/** What holds the altar's own flame. The shader draws each. */
const VESSELS = { clay: 0, spouted: 1, stone: 2, standing: 3, hanging: 4, lotus: 5 };

export interface Scene extends Framing {
  /** GLSL that draws everything above the ledge, as `void view(vec2 q, inout float tone, inout vec3 fire)`. */
  view: string;
  /** A visitor's lamps stand on the altar itself, so nothing here slides behind it. */
  onTheAltar?: boolean;
  /** GLSL with its own `main`, for a scene that isn't one picture on a ledge. */
  finish?: string;
  /** Array sizes the GLSL names in capitals. */
  sizes?: Record<string, number>;
  /** The altar's own lamp. A small clay cup, unless it says otherwise. */
  vessel?: keyof typeof VESSELS;
  textures?(): Record<string, HTMLCanvasElement>;
  /** Costly pictures the graphics card draws once, at the start. */
  bakes?: Bake[];
  /** The names of its pictures, if it can be shown before they are drawn. They and the bakes come into view after. */
  later?: string[];
  /** Where its water is measured from, and how large, if that isn't the scene's own horizon and unit. */
  water?(view: View): { x: number; y: number; size: number };
  uniforms?(time: number, offered: Offered[], view: View): Record<string, Values>;
  /** The place in the sky this scene has for the moon. */
  moon?: Spot;
  /** Where a lamp this visitor set out stands, and how large it looks there. */
  offered(lamp: Afloat, view: View): [x: number, y: number, size: number];
  snow?: boolean;
  /** An open fire in the scene that throws sparks, and whether it smokes. */
  blaze?: { at: Point; smokes: boolean };
  /** What comes here when the visitor has been still for a while. */
  life?: Life;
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

/** A stick of incense: its foot, how tall a whole one is, and how much of one stands there, 0 to 1. */
export interface Incense {
  x: number;
  y: number;
  whole: number;
  height: number;
  /** How far it leans to the right, as a share of its height. */
  leans: number;
  burns: boolean;
  out: boolean;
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
  /** The month at the visitor's, 1 to 12, and how many seconds they have been still. */
  month(): number;
  still(): number;
  /** The lamps this visitor has set out here. */
  offered(): Afloat[];
  /** The flame in the visitor's hand, in the window's own pixels. */
  held(): { x: number; y: number; size: number } | undefined;
  /** How far the carved eye over the altar of five has woken, 0 to 1. */
  awake?(): number;
  /** How far the star over the altar of five has opened for someone sitting still, 0 to 1. */
  open?(): number;
  /** How far the light has formed in the last altar's dark glass, 0 to 1. Other altars have none. */
  glass?(): number;
  /** On the altar that holds several, how far each lamp has been lit. */
  each?(): number[];
  /** How far the room has dimmed around a flame lifted before the five, and whether their lamps wait to be lit, 0 to 1. */
  arati?(): number;
  waiting?(): number;
  /** The stick of incense on the altar of five, in the window's own pixels, and how high the light has risen since it went out. */
  incense?(): Incense | undefined;
  risen?(): number;
  /** Which of those pictures today's line belongs to. */
  today?(): number;
}

/** Where the tip of the incense is from the place its lamp stands, in the lamp's own size. The shader draws the stick there. */
const INCENSE_TIP = { x: 1.02 + 0.125, y: 0.12 - 1.25 };
/** How high in its cup the stick on the altar of five stands, as a share of a whole one. */
const STANDS_IN_CUP = 0.045;
/** How far above the picture's foot an ordinary lamp's flame begins, in the lamp's own size. */
const STANDS = 0.2;
/** How many times a browser may take the graphics card back before a scene that won't build is left alone. */
const GIVES_UP_AFTER = 3;
/** What comes when a visitor is still: how long they have to be, how long it takes to come, and to go. */
const QUIET = { waits: 9, comes: 2.5, goes: 0.7 };
/** How far the scene slides behind the altar as a hand moves, in scene units, and how slowly it follows. */
const DEPTH = { across: 0.008, down: 0.005, follows: 0.7 };
/** How long the land behind an altar takes to come into view, once it is drawn. */
const ARRIVES_MS = 1400;
const TOUCHES = 6;
/** Every stick of incense gives two threads of smoke, one thin and one wide. */
const INCENSE_THREADS = 2;
const TOUCH_EVERY_S = 0.11;
/** How long a still picture's smoke has been rising. */
const SMOKE_ALREADY_S = 5;

const OPENING_TIME = 40;
/** An altar that only touches the edge of the screen counts as seen, so its neighbors would be drawn as well. */
const PAST_THE_EDGE = "-2px 0px";
/** How long a lamp takes to come to rest: from the altar's own lamp, and from the hand that let it go. */
const LEAVING_S = 3;
const LETTING_GO_S = 1.6;
/** How long after a lamp is set before its story's glint shows beside it. */
const TELLS_AFTER_S = 9;
/** The story that a visitor's own lamp opens. */
const LAMP_STORY = "lamp";

type Setter = (name: string, value: Values) => void;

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

interface Loaded {
  /** When every picture is there. */
  whole: Promise<void>;
  set: Setter;
  /** Makes the scene's own program current again, after others have drawn. */
  use(): void;
  sendAir(): void;
  drawLoose: ReturnType<typeof looseDrawer>;
}

/** Loads the scene onto the graphics card. Runs again if the browser takes the card back. */
async function prepare(gl: WebGLRenderingContext, scene: Scene, id: string): Promise<Loaded> {
  const sizes = { OFFERED: OFFERED_AT_MOST, TOUCHES, VESSEL: VESSELS[scene.vessel ?? "clay"], ...scene.sizes };
  const source = Object.entries(sizes).reduce(
    (text, [name, size]) => text.replaceAll(new RegExp(`\\b${name}\\b`, "g"), String(size)),
    [prelude, eye, shrine, offeredLamps, scene.view, scene.finish ?? finish].join("\n"),
  );
  const drawing = drawingsFor(id, scene);
  const program = await linkQuietly(gl, source);
  const drawings = scene.later?.map((name) => [name, undefined] as const) ?? Object.entries(await drawing);

  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const bakes = scene.bakes ?? [];
  const bakeAll = () => bakes.forEach((bake, i) => bakeTexture(gl, bake, drawings.length + i));
  if (!scene.later) bakeAll();
  gl.useProgram(program);
  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name) ?? null;
  };

  const hang = (image: TexImageSource | undefined, unit: number) => {
    smoothTexture(gl, unit);
    if (image) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    if (image instanceof ImageBitmap) image.close();
  };
  drawings.forEach(([name, image], unit) => {
    hang(image, unit);
    gl.uniform1i(place(name), unit);
  });
  bakes.forEach((bake, i) => {
    if (scene.later) hang(undefined, drawings.length + i);
    gl.uniform1i(place(bake.name), drawings.length + i);
  });
  const airUnit = drawings.length + bakes.length;
  const air = smoothTexture(gl, airUnit);
  gl.uniform1i(place("uAir"), airUnit);
  const drawLoose = looseDrawer(gl);

  const use = () => {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  };
  const hangTheRest = async () => {
    const drawn = await drawing;
    if (gl.isContextLost()) return;
    use();
    scene.later!.forEach((name, unit) => hang(drawn[name], unit));
    bakeAll();
  };

  return {
    drawLoose,
    whole: scene.later ? hangTheRest() : Promise.resolve(),
    use,
    sendAir() {
      const { columns, rows, picture } = room.grid;
      gl.activeTexture(gl.TEXTURE0 + airUnit);
      gl.bindTexture(gl.TEXTURE_2D, air);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, picture);
    },
    set(name, value) {
      if (typeof value === "number") gl.uniform1f(place(name), value);
      else if (value.length === 2) gl.uniform2fv(place(name), value);
      else gl.uniform4fv(place(name), value);
    },
  };
}

export interface Playing {
  /** Draws again now, for a visitor who asked for no motion. */
  refresh(): void;
  /** Builds the scene before it is first seen, so scrolling to it doesn't stutter. */
  warm(): Promise<void>;
  /** A petal comes loose at this place in the window, in pixels, moving at this pace in window heights a second. */
  shed(x: number, y: number, pace: Point): void;
  /** How the lamp's own flame stands just now, or one of the five on the altar that holds them. */
  flame(i?: number): Flame;
  /** Every flame here leaps up. */
  flare(): void;
  /** The place in the scene under a point in the window, unless the ledge or the words are there. */
  under(x: number, y: number): Spot | undefined;
}

export function play(scene: Scene, altar: Altar, telling: Telling): Playing {
  const { canvas } = altar;
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  const flames = (altar.icons ?? [altar.lamp]).map(() => new Flame());
  const flameAt = (i = 0) => flames[i] ?? flames[0]!;
  if (!gl) return { refresh() {}, warm: async () => {}, shed() {}, flame: flameAt, flare() {}, under: () => undefined };
  let loaded: Loaded | undefined;
  let loading: Promise<void> | undefined;
  let drawn = false;
  let broken = false;
  let restored = 0;
  let wholeAt = Infinity;

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let next = keepDetail();
  let detail = 1;
  const traveling = new Flame();
  const hanging = scene.vessel === "hanging" ? new Hanging() : undefined;
  const things: LooseThings = { creatures: [], glimmers: [], here: 0, threads: [], petals: new Petals() };
  const life = new Shy(QUIET);
  let lastSplash: number | undefined;
  /** The scene is farther off than the altar, so it shifts a little less than the hand that looks past it. */
  const lean = { x: scene.onTheAltar ? 0 : -DEPTH.across, y: 0 };
  const touches: { x: number; y: number; at: number; hard: number }[] = [];
  let looseFor = 0;
  let frame = 0;
  const began = performance.now();
  let previous = 0;
  let seen = false;

  /** Smoke, snow and sparks for a view of this shape. A still picture starts them afresh each time it is drawn. */
  const letLoose = (aspect: number) => {
    if (Math.abs(aspect - looseFor) < 0.05 && !still.matches) return;
    looseFor = aspect;
    if (scene.snow) things.flakes = new Flakes(Math.round(Math.min(340, 110 + 150 * aspect)), aspect, 34);
    if (scene.blaze) things.embers = new Embers(21);
    things.threads = [
      { smoke: new Smoke(1), wide: 1, dense: 0.95 },
      { smoke: new Smoke(0.8), wide: 1.5, dense: 0.5 },
      ...(scene.blaze?.smokes ? [{ smoke: new Smoke(1.5), wide: 4.6, dense: 0.34 }] : []),
    ];
  };

  /** The view is only measured afresh when something on the altar has moved. */
  let measured = "";
  let view: View | undefined;
  const lookAround = (): View => {
    const box = canvas.getBoundingClientRect();
    const inside = (element: HTMLElement): Box => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return { left: left - box.left, top: top - box.top, right: right - box.left, bottom: bottom - box.top };
    };
    const beside = (altar.icons ?? []).map(({ lamp }) => inside(lamp));
    const lowest = Math.max(...beside.map(({ bottom }) => bottom));
    const layout: Layout = {
      wide: box.width,
      high: Math.min(box.height, innerHeight),
      ledge: inside(altar.words).top,
      picture: inside(altar.picture),
      pictures: (altar.icons ?? [altar]).map(({ picture }) => inside(picture)),
      lamp: inside(altar.lamp),
      lamps: beside
        .filter(({ bottom }) => lowest - bottom < 2)
        .map(({ left, right }) => (left + right) / 2)
        .sort((a, b) => a - b),
    };
    const now = JSON.stringify(layout, (_, value) => (typeof value === "number" ? Math.round(value * 10) / 10 : value));
    if (!view || now !== measured) view = viewOf(scene, layout);
    measured = now;
    return view;
  };

  /** Where each of the visitor's lamps is: on its way from a hand or from the altar's lamp, and then at rest. */
  const offeredNow = (around: View, own: Offered): (Offered & { settled: number })[] =>
    telling.offered().map((lamp) => {
      const [x, y, size] = scene.offered(lamp, around);
      const [fromX, fromY] = lamp.where ?? [own.x, own.y];
      const gone = still.matches ? 1 : Math.min(1, lamp.age / (lamp.where ? LETTING_GO_S : LEAVING_S));
      const aboard = 1 - gone ** 0.6;
      const lift = 0.07 * Math.sin(Math.PI * Math.min(1, gone ** 0.6)) * (lamp.where ? 0 : 1);
      return {
        x: x + (fromX - x) * aboard,
        y: y + (fromY - y) * aboard - lift,
        size: size + (own.size - size) * aboard,
        age: still.matches ? Math.max(lamp.age, 3600) : lamp.age,
        settled: Math.max(0.001, Math.min(1, gone * 2 - 1)),
      };
    });

  /** Loads the scene once, however many ask for it. */
  const build = (): Promise<void> => {
    const card = restored;
    loading ??= prepare(gl, scene, altar.section.id).then(
      (made) => {
        if (card !== restored || gl.isContextLost()) return;
        loaded = made;
        wholeAt = Infinity;
        made.whole.then(() => {
          wholeAt = scene.later ? performance.now() : -Infinity;
          if (still.matches) refresh();
        }, console.error);
      },
      (error: unknown) => {
        if (card !== restored) return;
        broken = true;
        canvas.hidden = true;
        console.error(error);
      },
    );
    return loading;
  };

  const draw = (time: number, passed = 0) => {
    if (!loaded) return;
    drawn = true;
    canvas.dataset["drawn"] = "";
    const { set } = loaded;
    loaded.use();
    const box = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio, 2) * detail;
    const width = Math.round(box.width * ratio);
    const height = Math.round(box.height * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    const around = lookAround();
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
    /* Where the lamp stands on the ledge, or would, if it hangs over it. */
    const stand = { x: wick.x, y: bottom - wick.size * STANDS };
    if (hanging) wick.x += Math.tan(hanging.swing) * wick.y;
    const [, wordsTop = 0] = inside(altar.words);
    const unit = around.unit * ratio;
    if (passed && !scene.onTheAltar) {
      const [towardX, towardY] = room.hand ? [room.hand.x / innerWidth - 0.5, room.hand.y / innerHeight - 0.5] : [0, 0];
      const follow = 1 - Math.exp(-passed / DEPTH.follows);
      lean.x += (-DEPTH.across + DEPTH.across * 2 * towardX - lean.x) * follow;
      lean.y += (DEPTH.down * 2 * towardY - lean.y) * follow;
    }
    const wide = scene.width + lean.x;
    const horizon = around.horizon * ratio - lean.y * unit;
    const across = (px: number) => wide - (width - px) / unit;
    const down = (px: number) => (px - horizon) / unit;
    const onScreen = ([x, y]: Spot): Point => [width - (wide - x) * unit, horizon + y * unit];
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
    set("uStand", [stand.x, stand.y]);
    if (hanging) set("uSwing", hanging.swing);
    set("uAwake", telling.awake?.() ?? 0);
    set("uOpen", telling.open?.() ?? 0);
    set("uArrived", still.matches && wholeAt < Infinity ? 1 : Math.min(1, Math.max(0, (performance.now() - wholeAt) / ARRIVES_MS)));
    set("uCalm", still.matches ? 1 : room.calm);
    if (altar.icons) {
      const lit = telling.each?.() ?? [];
      set("uPictures", altar.icons.flatMap(({ picture }) => inside(picture)));
      set("uWicks", altar.icons.flatMap(({ lamp }, i) => {
        const { x, y, size } = wickOf(lamp);
        return [x, y, size, lit[i] ?? 1];
      }));
      set("uToday", telling.today?.() ?? -1);
      set("uArati", telling.arati?.() ?? 0);
      set("uWaiting", telling.waiting?.() ?? 0);
      set("uRisen", telling.risen?.() ?? 0);
    }
    const stick = telling.incense?.();
    if (stick) {
      set("uStick", [(stick.x - box.left) * ratio, (stick.y - box.top) * ratio, stick.whole * ratio, stick.height]);
      set("uStickBurns", [stick.burns ? 1 : 0, stick.out ? 1 : 0, stick.leans, 0]);
    }
    const tipOf = (one: Incense | undefined): Point | undefined => {
      if (!one?.burns) return undefined;
      const up = one.whole * (STANDS_IN_CUP + one.height);
      return [(one.x - box.left + up * one.leans) / room.high, (one.y - box.top - up) / room.high];
    };
    set("uGlass", telling.glass ? Math.max(0.001, telling.glass()) : 0);

    /* Everything below is in window heights from the section's corner, which is how the air is measured. */
    const high = room.high * ratio;
    const air = room.from(box.left, box.top);
    const place = (x: number, y: number): Point => [x / high, y / high];
    const { columns, rows } = room.grid;
    set("uAirAt", [rows / columns / high, 1 / high, ((box.left / room.high) * rows) / columns, box.top / room.high]);
    loaded.sendAir();
    const burning = altar.icons ? altar.icons.map(({ lamp }) => wickOf(lamp)) : [wick];
    if (passed) {
      burning.forEach(({ x, y, size }, i) => {
        flames[i]!.step(air.at(...place(x, y - size * 0.6)), passed);
        room.warm(x / ratio + box.left, (y - size) / ratio + box.top, 0.3 * telling.lit(), passed);
      });
      hanging?.step(air.at(...place(wick.x, wick.y))[0], passed);
      if (carried) traveling.step(air.at((carried.x - box.left) / room.high, (carried.y - box.top) / room.high), passed);
    }
    if (still.matches) {
      flames.forEach((_, i) => (flames[i] = new Flame()));
      touches.length = 0;
    }
    set("uBody", [flames[0]!.lean, flames[0]!.height]);
    set("uCarriedBody", [traveling.lean, traveling.height]);
    if (altar.icons) set("uBodies", flames.flatMap(({ lean, height }) => [lean, height, 0, 0]));

    const hand = room.hand;
    if (hand && passed && hand.pace > 0.06 && performance.now() - hand.at < 60) {
      const sea = scene.water?.(around) ?? { x: 0, y: 0, size: 1 };
      const [hx, hy] = [(across((hand.x - box.left) * ratio) - sea.x) / sea.size, (down((hand.y - box.top) * ratio) - sea.y) / sea.size];
      const wet = hy > 0.004 && (hand.y - box.top) * ratio < wordsTop;
      if (wet && time - (touches.at(-1)?.at ?? -1) > TOUCH_EVERY_S) {
        touches.push({ x: hx, y: hy, at: time, hard: Math.min(0.5, 0.1 + hand.pace * 0.22) });
        if (touches.length > TOUCHES) touches.shift();
      }
    }
    const rings = new Float32Array(TOUCHES * 4);
    touches.forEach(({ x, y, at, hard }, i) => rings.set([x, y, time - at, time - at < 5 ? hard : 0], i * 4));
    set("uTouches", rings);
    set("uBeat", telling.beat);
    set("uLit", telling.lit());
    set("uAway", still.matches ? 0 : -box.top / around.high);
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
    if (scene.moon) set("uMoonAt", [...moonIn(scene.moon, around), (MOON_SIZE * around.high) / around.unit, 0]);
    set("uFeast", telling.feast() ? telling.lit() : 0);
    set("uWidth", wide);
    const offered = offeredNow(around, { x: across(wick.x), y: down(wick.y), size: wick.size / unit / 1.6, age: 0 });
    const lamps = new Float32Array(OFFERED_AT_MOST * 4);
    const ages = new Float32Array(OFFERED_AT_MOST * 4);
    offered.forEach(({ x, y, size, age, settled }, i) => {
      lamps.set([x, y, size, settled], i * 4);
      ages.set([age], i * 4);
    });
    set("uOffered", lamps);
    set("uOfferedAge", ages);
    const held = telling.held();
    set("uHand", held ? [across((held.x - box.left) * ratio), down((held.y - box.top) * ratio), (held.size * ratio) / unit, 1] : [0, 0, 1, 0]);
    for (const [name, value] of Object.entries(scene.uniforms?.(time, offered, around) ?? {})) set(name, value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    letLoose(width / high);
    const tip = altar.icons ? tipOf(stick) : place(stand.x + wick.size * INCENSE_TIP.x, stand.y + wick.size * INCENSE_TIP.y);
    const blaze = scene.blaze && place(...onScreen(scene.blaze.at));
    const waft = (seconds: number) =>
      things.threads.forEach(({ smoke }, i) => smoke.step(air, i < INCENSE_THREADS ? tip && [tip[0] + 0.0006 * i, tip[1]] : blaze!, seconds));
    if (passed) {
      waft(passed);
      things.flakes?.step(air, passed);
      if (blaze) {
        things.embers?.step(air, blaze, passed);
        room.warm(blaze[0] * room.high + box.left, (blaze[1] - 0.03) * room.high + box.top, 0.5, passed);
      }
      things.petals.step(air, wordsTop / high - 0.022, passed);
    } else if (!things.threads[0]?.smoke.points.length) {
      for (let i = 0; i < SMOKE_ALREADY_S * 60; i += 1) waft(1 / 60);
    }
    life.step(still.matches ? 0 : telling.still(), passed);
    things.here = life.here;
    things.creatures = [];
    things.glimmers = [];
    if (life.here > 0) {
      const now = { view: around, since: life.since, here: life.here, time, day: light.day, stars: light.stars, month: telling.month() };
      const { creatures = [], lights = [], splash } = scene.life?.(now) ?? {};
      const falling = scene.moon && scene.life && !altar.icons ? meteor(now, moonIn(scene.moon, around)) : [];
      const toHeights = unit / high;
      things.creatures = creatures.map(({ x, y, long, surface, ...rest }) => {
        const [atX, atY] = place(...onScreen([x, y]));
        return { ...rest, x: atX, y: atY, long: long * toHeights, surface: surface === undefined ? Infinity : place(...onScreen([x, surface]))[1] };
      });
      things.glimmers = [...lights, ...falling].map(({ x, y, size, ...rest }) => {
        const [atX, atY] = place(...onScreen([x, y]));
        return { ...rest, x: atX, y: atY, size: size * toHeights };
      });
      if (splash && splash.number !== lastSplash) {
        lastSplash = splash.number;
        touches.push({ x: splash.at[0], y: splash.at[1], at: time, hard: splash.hard });
        if (touches.length > TOUCHES) touches.shift();
      }
    } else lastSplash = undefined;
    const [lampX, lampY] = place(wick.x, wick.y - wick.size * 0.5);
    loaded.drawLoose(
      things,
      {
        day: light.day,
        fire: blaze ?? [lampX, lampY],
        carries: blaze ? 0.16 : 0.12,
        glow: (0.45 + 0.55 * light.lamps) * telling.lit(),
        ledge: wordsTop / high - 0.012,
        shown: Math.max(0, 1 - 1.5 * Math.abs(still.matches ? 0 : box.top / around.high)),
      },
      high,
    );

    const frame = (right - left) * FRAME;
    const picture = {
      left: (left - frame) / ratio,
      top: (top - frame) / ratio,
      right: (right + frame) / ratio,
      bottom: bottom / ratio,
    };
    const [lampLeft = 0, lampTop = 0, lampRight = 0, lampBottom = 0] = inside(altar.lamp).map((v) => v / ratio);
    const lampBox = { left: lampLeft, top: lampTop, right: lampRight, bottom: lampBottom };
    const newest = offered.at(-1);
    const told = { ...scene.spots(time), ...(newest && newest.age > TELLS_AFTER_S ? { [LAMP_STORY]: [newest.x, newest.y - newest.size * 2.4] as Spot } : {}) };
    const places = Object.entries(told).filter(([name]) => altar.spots.has(name));
    const glints = places.map(([, at]) => {
      const [x, y] = onScreen(at);
      return { x: x / ratio, y: y / ratio };
    });
    for (const [name, button] of altar.spots) button.hidden = !(name in told);
    placeGlints(glints, [picture, lampBox], box.width).forEach((at, i) => {
      const button = altar.spots.get(places[i]![0])!;
      button.style.transform = `translate(${at.x - FINGER / 2}px, ${at.y - FINGER / 2}px)`;
    });
  };

  const step = (now: number) => {
    if (broken) return;
    frame = requestAnimationFrame(step);
    if (!room.isDue(now, previous)) return;
    const passed = Math.min(0.05, (now - previous) / 1000);
    if (!room.rest) detail = next(now - previous);
    previous = now;
    room.breathe(now);
    draw((now - began) / 1000 + OPENING_TIME, passed);
  };

  const refresh = () => {
    cancelAnimationFrame(frame);
    if (broken || gl.isContextLost() || !seen) return;
    if (!loaded) return void build().then(() => loaded && refresh());
    if (still.matches) draw(OPENING_TIME);
    else if (!document.hidden) frame = requestAnimationFrame(step);
  };

  new IntersectionObserver(
    ([entry]) => {
      seen = entry?.isIntersecting ?? true;
      refresh();
    },
    { rootMargin: PAST_THE_EDGE },
  ).observe(canvas);
  const sizes = new ResizeObserver(() => still.matches && refresh());
  for (const part of [canvas, altar.picture, altar.lamp, altar.words]) sizes.observe(part);
  void document.fonts.ready.then(refresh);
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    loaded = loading = undefined;
    drawn = false;
    delete canvas.dataset["drawn"];
    /* A card that is taken back while a shader is being built looks just like a shader that can't be built. */
    restored += 1;
    broken &&= restored > GIVES_UP_AFTER;
    canvas.hidden = broken;
    next = keepDetail();
    refresh();
  });
  document.addEventListener("visibilitychange", refresh);
  still.addEventListener("change", refresh);

  return {
    refresh,
    async warm() {
      if (broken || gl.isContextLost()) return;
      await build();
      if (!drawn) draw(OPENING_TIME);
    },
    shed(x, y, pace) {
      const box = canvas.getBoundingClientRect();
      things.petals.shed([(x - box.left) / room.high, (y - box.top) / room.high], pace);
    },
    flame: flameAt,
    flare() {
      if (!still.matches) flames.forEach((flame) => flame.flare());
    },
    under(x, y) {
      const around = lookAround();
      const box = canvas.getBoundingClientRect();
      const [left, top] = [x - box.left, y - box.top];
      if (top > around.ledge * around.unit + around.horizon - LIP * around.unit) return undefined;
      return [scene.width + lean.x - (around.wide - left) / around.unit, (top - around.horizon) / around.unit + lean.y];
    },
  };
}
