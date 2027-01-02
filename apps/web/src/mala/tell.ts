import { altarDay, beadAt, feltAt, GURU, Pull, QUIET } from "@yogananda/core";
import { StaysAwake } from "../altar/awake.ts";
import { keep, recall } from "../altar/keep.ts";
import { room } from "../scenes/room.ts";
import { regain } from "../world/regain.ts";
import { drawMala } from "./drawn.ts";
import { feel, touched } from "./felt.ts";
import { hang } from "./string.ts";

/** How the string settles once the thumb lets go: how quickly, and how little it swings past. */
const [SETTLES, HOLDS_BACK] = [15, 0.78];
/** Under the thumb it comes along at once. */
const FOLLOWS = 34;
/** A told bead keeps its light a little while, in seconds. */
const LIGHT_LASTS_S = 3.4;
/** Someone who stays with a bead this long is told its name. */
const RESTS_MS = 1600;
/** After a while without a touch it draws half as often. */
const [IDLE_AFTER_MS, IDLE_MS] = [20_000, 30];
const CALM_AFTER_MS = 2500;
/** At the end of a round: how quickly the light comes, and goes, in seconds. */
const [COMES_S, GOES_S] = [2.6, 3.5];
/** A turn of a wheel is one bead, until it has been quiet this long. */
const WHEEL_QUIET_MS = 140;
/** A thumb that went this far pulls, and one that went this far doesn't press what it lay on. */
const [PULLS_PX, SLIPS_PX] = [8, 20];
const HOW = "Draw your thumb down, a bead for each breath or prayer.";

interface Bead {
  name: string;
  story: string;
  drawing: string;
  page?: string;
}

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const [stage, canvas, told, name, story, link] = [find("[data-mala]"), find<HTMLCanvasElement>("[data-mala] canvas"), find("[data-told]"), find("[data-name]"), find("[data-story]"), find<HTMLAnchorElement>("[data-read]")];
const beads = JSON.parse(find("[data-beads]").textContent) as Bead[];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};

/** A round that was begun today goes on where it was left. */
const left = recall<{ day: string; pulls: number } | undefined>("mala", undefined);
let pulls = left?.day === altarDay(new Date()) ? left.pulls : 0;
let [shown, speed] = [pulls, 0];
/** Whatever lies on the glass, by its pointer: how far it has gone, and the bead that it was let feel: one on, one back, or none yet. */
interface Touch {
  y: number;
  far: number;
  pull: Pull;
  felt: -1 | 0 | 1;
}
const touches = new Map<number, Touch>();
/** The one of them that pulls: the first that moves, because a hand may rest there too. */
let held: Touch | undefined;
/** Whether the last touch was a pull, and not a press. */
let pulled = false;
let movedAt = performance.now();
let round = 0;
let changed = true;
const lights = new Map<number, number>();
const screen = new StaysAwake(document, navigator.wakeLock, () => undefined);

const bead = () => beads[beadAt(pulls)]!;
const draw = () => drawMala(canvas, (one) => beads[one]!.drawing, () => (changed = true));
let drawn = draw();
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  drawn = undefined;
});
canvas.addEventListener("webglcontextrestored", () => {
  drawn = draw();
  changed = true;
});

regain();

const lay = () => {
  const { thumb, radius } = hang(0, canvas.clientWidth, canvas.clientHeight);
  for (const [name, px] of [["--thumb-x", thumb.x], ["--thumb-y", thumb.y], ["--bead", radius]] as const) stage.style.setProperty(name, `${px}px`);
  changed = true;
};
new ResizeObserver(lay).observe(canvas);

const openStory = (open: boolean) => {
  story.hidden = !open;
  told.setAttribute("aria-expanded", String(open));
};

let resting = 0;
const rest = () => {
  clearTimeout(resting);
  resting = window.setTimeout(() => (stage.dataset["resting"] = ""), RESTS_MS);
};
/** Shows what there is to say about the bead under the thumb. */
const describe = () => {
  const { name: called, story: text, page } = bead();
  name.textContent = pulls === 0 ? HOW : called;
  find("[data-hint]").textContent = `${called}: its story`;
  find("[data-text]").textContent = text;
  link.hidden = !page;
  if (page) link.href = page;
};

const stir = () => {
  movedAt = performance.now();
  changed = true;
  delete stage.dataset["resting"];
  rest();
};

const tell = (by: -1 | 0 | 1) => {
  stir();
  if (!by) return;
  pulls += by;
  if (still.matches) shown = pulls;
  keep("mala", { day: altarDay(new Date()), pulls });
  openStory(false);
  describe();
  void screen.keep();
};
/** Lets the thumb feel the bead that comes next, or the one before. */
const feelNext = (by: 1 | -1) => feel(feltAt(pulls + by, by));

/* The whole screen is the string, and whatever lies over it, so that nobody has to look for it. */
addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  pulled = false;
  touched();
  const { radius } = hang(0, canvas.clientWidth, canvas.clientHeight);
  touches.set(event.pointerId, { y: event.clientY, far: 0, pull: new Pull(event.clientY, radius * 2.14), felt: 0 });
});
const move = (event: PointerEvent) => {
  const touch = touches.get(event.pointerId);
  if (!touch || (held && touch !== held)) return;
  touch.far = Math.max(touch.far, Math.abs(event.clientY - touch.y));
  const along = touch.pull.move(event.clientY);
  if (touch.far <= PULLS_PX) return;
  held = touch;
  stir();
  if (!held.felt && Math.abs(along) > 0.5) {
    held.felt = along > 0 ? 1 : -1;
    feelNext(held.felt);
  }
};
addEventListener("pointermove", move);
const letGo = (event: PointerEvent) => {
  /* Of a quick pull on a busy phone, only the beginning and the end may be told. */
  if (event.type === "pointerup") move(event);
  const touch = touches.get(event.pointerId);
  touches.delete(event.pointerId);
  if (!touch || touch !== held) return;
  const { pull, far, felt } = touch;
  held = undefined;
  /* Whoever has closed their eyes counts by what they feel. So what was felt is told, wherever the thumb went after that. */
  const by = felt || (event.type === "pointerup" ? pull.end() : 0);
  if (by && !felt) feelNext(by);
  pulled = by !== 0 || far > SLIPS_PX;
  tell(by);
};
addEventListener("pointerup", letGo);
addEventListener("pointercancel", letGo);
/* A pull may begin on a link or on the bead itself, and doesn't press it. */
const press = (event: MouseEvent) => {
  if (event.detail === 0 || !pulled) return;
  event.preventDefault();
  event.stopPropagation();
};
addEventListener("click", press, { capture: true });
addEventListener("dragstart", (event) => event.preventDefault());
/* A thumb may rest before it pulls, and a mouse may still ask for the menu of a link. */
addEventListener("contextmenu", (event) => (touches.size || !(event.target as Element).closest("a")) && event.preventDefault());

/* Pressed and not pulled, a bead tells its story. */
told.addEventListener("click", () => {
  stage.dataset["resting"] = "";
  clearTimeout(resting);
  describe();
  name.textContent = bead().name;
  openStory(story.hasAttribute("hidden"));
});

addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !story.hidden) {
    event.preventDefault();
    return openStory(false);
  }
  const onButton = event.target instanceof Element && event.target.closest("a, button") !== null;
  const by = ({ ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 } as const)[event.key] ?? (!onButton && (event.key === " " || event.key === "Enter") ? 1 : 0);
  if (!by || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  feelNext(by);
  tell(by);
});

for (const [button, by] of [["[data-next]", 1], ["[data-before]", -1]] as const) find(button).addEventListener("click", () => tell(by));

let [turned, turnedAt] = [false, 0];
stage.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    if (event.timeStamp - turnedAt > WHEEL_QUIET_MS) turned = false;
    turnedAt = event.timeStamp;
    if (turned || !event.deltaY) return;
    turned = true;
    tell(event.deltaY > 0 ? 1 : -1);
  },
  { passive: false },
);

let drawnAt = performance.now();
const step = (now: number) => {
  requestAnimationFrame(step);
  const quiet = now - movedAt;
  if (quiet > IDLE_AFTER_MS && now - drawnAt < IDLE_MS) return;
  const passed = Math.min(0.05, Math.max(0, (now - drawnAt) / 1000));
  drawnAt = now;
  const to = pulls + (held?.pull.along ?? 0);
  if (still.matches) shown = to;
  else {
    const quick = held ? FOLLOWS : SETTLES;
    for (let i = 0; i < 4; i += 1) {
      speed += (quick * quick * (to - shown) - 2 * (held ? 1 : HOLDS_BACK) * quick * speed) * (passed / 4);
      shown += speed * (passed / 4);
    }
  }
  const isRound = pulls !== 0 && beadAt(pulls) === GURU;
  round = still.matches ? Number(isRound) : Math.min(1, Math.max(0, round + (isRound ? passed / COMES_S : -passed / GOES_S)));
  /* The carving fills as its bead comes under the thumb, and empties slowly as it goes. */
  const near = Math.round(shown);
  for (const pull of new Set([near - 1, near, near + 1, ...lights.keys()])) {
    const here = smooth(1.25 - Math.abs(pull - shown) * 1.7);
    const light = Math.max(here, still.matches ? 0 : (lights.get(pull) ?? 0) - passed / LIGHT_LASTS_S);
    if (light > 0) lights.set(pull, light);
    else lights.delete(pull);
  }
  if (still.matches && !changed) return;
  changed = false;
  const calm = still.matches ? 1 : Math.max(QUIET * smooth((quiet - CALM_AFTER_MS) / 9000), smooth(round));
  if (!still.matches) {
    room.calm = calm;
    room.breathe(now);
  }
  drawn?.draw(
    { pulls: shown, glow: (pull) => smooth(lights.get(pull) ?? 0), round: smooth(round), calm, pace: -speed * 0.02 },
    still.matches ? 40 : now / 1000 + 40,
    still.matches ? 0 : passed,
  );
};

describe();
rest();
lay();
requestAnimationFrame(step);
