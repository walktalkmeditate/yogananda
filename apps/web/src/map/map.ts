import { burning, type Leg, legsOf, placeIn, type Stop, type Way } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { finished, place } from "../book/kept.ts";
import { regain } from "../world/regain.ts";
import { whereAll } from "./lamps.ts";
import { type Box, cornerOf, placeNames, type Side, type Wants } from "./names.ts";
import { NightMap, type Shown } from "./night-map.ts";

const root = document.documentElement;
const find = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const all = <T extends HTMLElement>(selector: string): T[] => [...document.querySelectorAll<T>(selector)];
const less = matchMedia("(prefers-reduced-motion: reduce)");

const { stops, way } = JSON.parse(find("[data-journey]").textContent!) as { stops: Stop[]; way: Way };
const legs = legsOf(way);
const isInTheSky = whereAll(stops).map(({ kind }) => kind !== "here");
const canvas = find<HTMLCanvasElement>("[data-night]");
regain();
const [sea, turns] = [find("[data-sea]"), find("[data-turns]")];
const [header, ...sections] = all("[data-words]");
const towns = all<HTMLAnchorElement>("[data-town]");

let map: NightMap | undefined;
let chosen: number | undefined;

/* ---- The names beside the lamps ---- */

/** How near a hand has to come to a lamp, in pixels. */
const REACH = { mouse: 22, touch: 34 };
/** The window's edges, and the icons in its corner, stay free. */
const [EDGE, CORNER] = [6, { left: 0, top: 0, wide: 130, high: 56 }];

let sizes: { wide: number; high: number }[] = [];
let covered: Box[] = [];
let sides: (Side | undefined)[] = [];
let lamps: Shown[] = [];
/** The lamp a hand is near. */
let near: number | undefined;

function measure(): void {
  sizes = towns.map((town) => ({ wide: town.offsetWidth, high: town.offsetHeight }));
  const { left, top, width, height } = sea.getBoundingClientRect();
  covered = [CORNER, { left: left - 8, top: top - 8, wide: width + 16, high: height + 16 }];
}

function mattersOf(i: number): number {
  if (i === chosen) return 200;
  return i === near ? 100 : stops[i]!.chapters.length + ("lit" in towns[i]!.dataset ? 0.5 : 0);
}

function placeTowns(shown: Shown[]): void {
  lamps = shown;
  if (!sizes.length) measure();
  const seen = shown.flatMap(({ isSeen }, i) => (isSeen ? [i] : []));
  const wants = seen.map((i): Wants => ({ ...shown[i]!, ...sizes[i]!, matters: mattersOf(i), over: isInTheSky[i]! }));
  const window = { left: EDGE, top: EDGE, wide: innerWidth - 2 * EDGE, high: innerHeight - 2 * EDGE };
  const now = placeNames(wants, window, covered, seen.map((i) => sides[i]));
  sides = new Array<Side | undefined>(stops.length).fill(undefined);
  seen.forEach((i, k) => {
    const [side, town] = [now[k], towns[i]!];
    sides[i] = side;
    /* A name that finds no room stays by its lamp, for whoever comes to it with the keyboard. */
    const [left, top] = cornerOf(side ?? "right", wants[k]!);
    town.style.translate = `${left.toFixed(1)}px ${top.toFixed(1)}px`;
  });
  towns.forEach((town, i) => {
    if (sides[i]) town.dataset["side"] = sides[i];
    else delete town.dataset["side"];
  });
}

function lampNear(x: number, y: number, reach: number): number | undefined {
  const far = lamps.map((lamp) => (lamp.isSeen ? Math.hypot(lamp.x - x, lamp.y - y) : Infinity));
  const closest = far.indexOf(Math.min(...far));
  return far[closest]! <= reach ? closest : undefined;
}
canvas.addEventListener("pointermove", ({ clientX, clientY, pointerType }) => {
  if (pointerType !== "mouse") return;
  const before = near;
  near = lampNear(clientX, clientY, REACH.mouse);
  if (near !== before) placeTowns(lamps);
  canvas.toggleAttribute("data-near", near !== undefined);
});
canvas.addEventListener("click", (event) => {
  const i = lampNear(event.clientX, event.clientY, (event as PointerEvent).pointerType === "mouse" ? REACH.mouse : REACH.touch);
  if (i !== undefined) location.hash = stops[i]!.id;
});

/* ---- Going to a place ---- */

/** Where nothing can be drawn, the page is a list, and its links go where links go. */
const isMapped = (): boolean => "mapped" in root.dataset;

const at = (i: number): string => `#${stops[(i + stops.length) % stops.length]!.id}`;

function show(): void {
  const i = stops.findIndex(({ id }) => `#${id}` === location.hash);
  chosen = i < 0 ? undefined : i;
  const open = chosen === undefined ? header! : sections[chosen]!;
  for (const words of [header!, ...sections]) words.toggleAttribute("data-open", words === open);
  turns.toggleAttribute("data-open", chosen !== undefined);
  if (chosen !== undefined) {
    find<HTMLAnchorElement>("[data-before]").href = at(chosen - 1);
    find<HTMLAnchorElement>("[data-next]").href = at(chosen + 1);
  }
  towns.forEach((town, k) => town.toggleAttribute("data-chosen", k === chosen));
  if (!isMapped()) return;
  scrollTo(0, 0);
  measure();
  map?.choose(chosen);
}
addEventListener("hashchange", () => {
  show();
  if (isMapped() && chosen !== undefined) sections[chosen]!.querySelector("h2")!.focus({ preventScroll: true });
});
addEventListener("keydown", (event) => {
  if (!isMapped() || chosen === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "Escape") {
    event.preventDefault();
    history.pushState(null, "", location.pathname);
    show();
  }
  if (event.key === "ArrowRight") location.hash = at(chosen + 1);
  if (event.key === "ArrowLeft") location.hash = at(chosen - 1);
});
find("[data-up]").addEventListener("click", (event) => {
  event.preventDefault();
  history.pushState(null, "", location.pathname);
  show();
});
addEventListener("popstate", show);

/* ---- The lamps ---- */

/** After someone has come, the way they have gone since the last time is drawn before them, and then its lamps are lit. */
const [LIGHTS_AFTER_MS, LAMP_AFTER_MS, NEXT_MS, ALL_WITHIN_MS] = [1500, 800, 420, 4000];
const isKnown = ({ needs }: Leg, done: ReadonlySet<number>): boolean => needs.every((one) => done.has(one));

function tellWhatIsFinished(done: ReadonlySet<number>): void {
  for (const chapter of all("[data-chapter]")) {
    const isFinished = done.has(Number(chapter.dataset["chapter"]));
    chapter.toggleAttribute("data-finished", isFinished);
    chapter.querySelector<HTMLElement>("[data-is-finished]")!.hidden = !isFinished;
  }
  stops.forEach((stop, i) => towns[i]!.toggleAttribute("data-lit", burning(stop, done) > 0));
  const stopped = placeIn(place()?.at ?? "");
  const here = stopped && stops.find(({ id }) => id === way[stopped.chapter]?.[0]);
  if (!here) return;
  const [chapter, town] = [find<HTMLAnchorElement>("[data-your-chapter]"), find<HTMLAnchorElement>("[data-your-place]")];
  [chapter.href, chapter.textContent] = [`/book/${stopped.chapter}/#${stopped.anchor}`, `chapter ${stopped.chapter}`];
  [town.href, town.textContent] = [`#${here.id}`, here.name];
  find("[data-you]").hidden = false;
}

function lightNew(before: ReadonlySet<number>, done: ReadonlySet<number>): void {
  const lit = stops.flatMap((stop, i) => (burning(stop, done) > burning(stop, before) ? [i] : []));
  const drawn = legs.flatMap((leg, k) => (isKnown(leg, done) && !isKnown(leg, before) ? [k] : []));
  const inTurn = <T>(all: T[], then: (one: T) => void, after: number): void =>
    all.forEach((one, k) => setTimeout(() => then(one), after + k * Math.min(NEXT_MS, ALL_WITHIN_MS / all.length)));
  inTurn(drawn, (k) => map?.drawLeg(k), LIGHTS_AFTER_MS);
  inTurn(lit, (i) => map?.light(i, burning(stops[i]!, done)), LIGHTS_AFTER_MS + (drawn.length ? LAMP_AFTER_MS : 0));
  keep("map", [...done]);
}

async function open(): Promise<void> {
  const [before, done] = [new Set(recall<number[]>("map", [])), new Set(finished())];
  tellWhatIsFinished(done);
  show();
  try {
    await document.fonts.ready;
    map = await NightMap.open(canvas, { stops, legs, burns: stops.map((stop) => burning(stop, before)), known: legs.map((leg) => isKnown(leg, before)) }, { still: () => less.matches, drawn: placeTowns });
    map.choose(chosen);
    lightNew(before, done);
  } catch (error) {
    console.error(error);
    delete root.dataset["mapped"];
    if (chosen !== undefined) sections[chosen]!.scrollIntoView();
    return;
  }
  new ResizeObserver(measure).observe(sea);
  addEventListener("resize", measure);
  /* Someone may come back to this very page from a chapter. */
  addEventListener("pageshow", ({ persisted }) => {
    if (!persisted) return;
    const [was, now] = [new Set(recall<number[]>("map", [])), new Set(finished())];
    tellWhatIsFinished(now);
    lightNew(was, now);
  });
}
void open();
