import { placeIn } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { chapterAt, chapterNear, CHAPTERS } from "../pillar/climb.ts";
import { Pillar } from "../pillar/pillar.ts";
import { regain } from "../world/regain.ts";
import { keptChapters } from "./keeping.ts";
import { finished, place, saints } from "./kept.ts";
import { pressedPicture } from "./pressed.ts";
import { Things } from "./things.ts";

const root = document.documentElement;
const find = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const less = matchMedia("(prefers-reduced-motion: reduce)");

const rows = [...document.querySelectorAll<HTMLElement>("[data-chapter]")];
const figures = new Map([...document.querySelectorAll<HTMLElement>("[data-face]")].map((one) => [one.dataset["face"]!, one]));
const stands = find("[data-stands]");
const rowOf = (chapter: number): HTMLElement => rows[chapter - 1]!;

/* ---- What this device remembers ---- */

/** Where they stopped reading, and where the light waits for them before they go through the chapters. */
let mine: number | undefined;

function showWhatIsKnown(): void {
  const [done, lit, at] = [new Set(finished()), new Set(saints()), placeIn(place()?.at ?? "")];
  rows.forEach((row, i) => {
    const isFinished = done.has(i + 1);
    row.toggleAttribute("data-finished", isFinished);
    row.querySelector<HTMLElement>("[data-is-finished]")!.hidden = !isFinished;
    const saint = row.querySelector<HTMLElement>("[data-of]");
    if (saint) saint.hidden = !lit.has(i + 1);
  });
  root.toggleAttribute("data-whole", done.size === CHAPTERS);
  pillar?.fit();
  mine = at?.chapter;
  if (!at) return;
  const goOn = find<HTMLAnchorElement>("[data-go-on]");
  goOn.href = `/book/${at.chapter}/#${at.anchor}`;
  goOn.querySelector("[data-words]")!.textContent = `Go on reading in chapter ${at.chapter}`;
  const flower = pressedPicture();
  if (!flower) return;
  /* The words beside it say already where it leads. */
  flower.alt = "";
  goOn.querySelector(".icon")!.replaceChildren(flower);
}
/** Without a signal, only these can be heard. */
async function showKept(): Promise<void> {
  const kept = new Set(await keptChapters());
  rows.forEach((row, i) => (row.querySelector<HTMLElement>("[data-is-kept]")!.hidden = !kept.has(i + 1)));
}

/* ---- The chapter whose turn it is ---- */

let middles: number[] = [];
let line = 0;
/** The chapter a hand points at, or the keyboard has come to. It calls the light before the page does. */
let pointed: number | undefined;
let now: number | undefined;

function measure(): void {
  const top = scrollY;
  middles = rows.map((row) => {
    const { top: above, height } = row.getBoundingClientRect();
    return above + top + height / 2;
  });
  line = readingLine();
}
/** Where the chapters are read, in pixels from the window's top. */
function readingLine(): number {
  const ruler = document.createElement("div");
  ruler.style.cssText = "position: fixed; height: var(--reading); visibility: hidden";
  document.body.append(ruler);
  const { height } = ruler.getBoundingClientRect();
  ruler.remove();
  return height;
}

/** How long the light has to stay with someone before they come out of the dark. Whoever flies through the book isn't shown everyone. */
const COMES_AFTER_MS = 160;
let comes: ReturnType<typeof setTimeout> | undefined;
let shown: string | undefined;

function bring(figure: HTMLElement | undefined): void {
  const picture = figure?.querySelector<HTMLImageElement>("img[data-src]");
  if (!picture) return;
  const from = picture.dataset["src"]!;
  delete picture.dataset["src"];
  /* One that didn't come is asked for again the next time. */
  picture.addEventListener("error", () => (picture.dataset["src"] = from), { once: true });
  picture.src = from;
}
function showFace(id: string): void {
  if (shown === id) return;
  shown = id;
  clearTimeout(comes);
  comes = setTimeout(async () => {
    const figure = figures.get(id)!;
    bring(figure);
    const isThere = await figure.querySelector("img")!.decode().then(() => true, () => false);
    if (shown !== id) return;
    for (const [other, one] of figures) one.toggleAttribute("data-shown", isThere && other === id);
  }, COMES_AFTER_MS);
}

let pillar: Pillar | undefined;
let things: Things | undefined;

function turn(): void {
  const at = scrollY + line;
  const isBefore = pointed === undefined && at < middles[0]! - (middles[1]! - middles[0]!) / 2;
  const chapter = pointed ?? (isBefore ? (mine ?? 1) : chapterAt(middles, at));
  if (pillar) {
    pillar.calls = chapter;
    if (less.matches) pillar.ask();
  }
  things?.call(Math.round(chapter));
  const next = isBefore ? undefined : Math.round(chapter);
  if (next === now && shown) return;
  if (now) rowOf(now).removeAttribute("data-now");
  now = next;
  if (!next) return showFace("yogananda");
  const row = rowOf(next);
  row.setAttribute("data-now", "");
  showFace(row.dataset["seen"]!);
  for (const near of [next - 1, next + 1, next + 2]) bring(figures.get(rows[near - 1]?.dataset["seen"] ?? ""));
}

/** A hand that only passes over a chapter doesn't call the light. One that leaves them has so long to come to what the lamp holds out, before the page calls it back. */
const [RESTS_MS, LEAVES_MS] = [110, 450];
let goes: { to: number | undefined; after: ReturnType<typeof setTimeout> } | undefined;
function point(chapter: number | undefined): void {
  clearTimeout(goes?.after);
  goes = undefined;
  pointed = chapter;
  turn();
}
function pointSoon(chapter: number | undefined): void {
  if (goes && goes.to === chapter) return;
  clearTimeout(goes?.after);
  goes = chapter === pointed ? undefined : { to: chapter, after: setTimeout(() => point(chapter), chapter ? RESTS_MS : LEAVES_MS) };
}
const chapterIn = (target: EventTarget | null): number | undefined => Number((target as Element | null)?.closest<HTMLElement>("[data-chapter]")?.dataset["chapter"]) || undefined;
addEventListener("pointermove", ({ target, clientX: x, clientY: y, pointerType }) => {
  if (pointerType !== "mouse") return;
  if (pillar) pillar.hand = { x, y };
  pointSoon(chapterIn(target));
});
root.addEventListener("pointerleave", () => {
  if (pillar) pillar.hand = undefined;
  point(undefined);
});
/** The keyboard is at a chapter, and it is still to be seen. */
function isAtHand(): boolean {
  const row = document.querySelector(":focus-visible")?.closest("[data-chapter]");
  const { top = -1, bottom = 0 } = row?.getBoundingClientRect() ?? {};
  return top >= 0 && bottom <= innerHeight;
}
/* While the page moves under a resting hand, the page calls. */
addEventListener("scroll", () => (pointed !== undefined && isAtHand() ? turn() : point(undefined)), { passive: true });
document.addEventListener("focusin", ({ target }) => (target as Element).matches(":focus-visible") && point(chapterIn(target)));
/* From a chapter the keyboard goes on to what its lamp holds out, and the light stays. */
document.addEventListener("focusout", ({ target, relatedTarget }) => chapterIn(relatedTarget) === chapterIn(target) || point(undefined));

/* ---- Taking hold of the pillar ---- */

/** A touch that moves less than this is a touch, and not a pull. */
const STIRS_PX = 6;
const scrollToChapter = (chapter: number, isSmooth: boolean): void => {
  const at = Math.min(CHAPTERS, Math.max(1, chapter));
  const [one, part] = [Math.floor(at), at % 1];
  const middle = middles[one - 1]! + (part ? (middles[one]! - middles[one - 1]!) * part : 0);
  scrollTo({ top: middle - line, behavior: isSmooth && !less.matches ? "smooth" : "instant" });
};
let held: { y: number; from: number; hasMoved: boolean } | undefined;
stands.addEventListener("pointerdown", (event) => {
  if (!pillar || event.button) return;
  stands.setPointerCapture(event.pointerId);
  held = { y: event.clientY, from: chapterAt(middles, scrollY + line), hasMoved: false };
});
stands.addEventListener("pointermove", ({ clientY }) => {
  if (!held || !pillar) return;
  const pulled = held.y - clientY;
  if (!held.hasMoved && Math.abs(pulled) < STIRS_PX) return;
  held.hasMoved = true;
  stands.dataset["held"] = "";
  scrollToChapter(held.from + pulled / pillar.between, false);
});
for (const over of ["pointerup", "pointercancel"] as const) {
  stands.addEventListener(over, ({ clientY, type }) => {
    if (held && !held.hasMoved && type === "pointerup" && pillar) scrollToChapter(chapterNear(pillar.heightAt(clientY)), true);
    held = undefined;
    delete stands.dataset["held"];
  });
}

/* ---- The lamps ---- */

/** After someone has come, the lamps they have earned since the last time are lit before them, one after another. */
const [LIGHTS_AFTER_MS, NEXT_MS, ALL_WITHIN_MS] = [1300, 380, 4000];
function lightNew(): void {
  const [before, done] = [new Set(recall<number[]>("pillar", [])), finished()];
  const fresh = done.filter((one) => !before.has(one)).sort((a, b) => a - b);
  fresh.forEach((chapter, k) => setTimeout(() => pillar?.light(chapter), LIGHTS_AFTER_MS + k * Math.min(NEXT_MS, ALL_WITHIN_MS / fresh.length)));
  keep("pillar", done);
}

let isOpen = false;
/** Something may have been finished, in a chapter they come back from or in another tab. */
function lookAgain(): void {
  showWhatIsKnown();
  if (isOpen) lightNew();
  turn();
}

async function open(): Promise<void> {
  showWhatIsKnown();
  measure();
  turn();
  const before = new Set(recall<number[]>("pillar", []));
  try {
    const ownSaints = new Set(JSON.parse(find("[data-saints]").textContent!) as number[]);
    pillar = new Pillar(find<HTMLCanvasElement>("[data-night]"), ownSaints, rows.map((_, i) => (before.has(i + 1) ? 1 : 0)), { still: () => less.matches, stands: () => stands.getBoundingClientRect() });
    turn();
    await pillar.open();
    isOpen = true;
    lightNew();
  } catch (error) {
    console.error(error);
    pillar = undefined;
    delete root.dataset["pillar"];
    return;
  }
  try {
    things = new Things(find("[data-thing]"), rows, { still: () => less.matches, light: () => pillar!.lightAt });
    turn();
  } catch (error) {
    /* A device may draw only one picture at a time. The pillar stands without what its lamps hold out. */
    console.error(error);
  }
}
addEventListener("resize", () => {
  measure();
  pillar?.fit();
  turn();
});
/* Type that arrives, or a line that a chapter gains, moves every row after it. */
new ResizeObserver(() => {
  measure();
  turn();
}).observe(find(".index"));
addEventListener("storage", lookAgain);
addEventListener("pageshow", ({ persisted }) => {
  void showKept();
  if (persisted) lookAgain();
});
regain();
void open();
