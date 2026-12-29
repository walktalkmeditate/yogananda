import "./icons.css";

const LONG_PRESS_MS = 450;
const STAYS_MS = 1400;

/** What an icon does now, for whoever hears the page and whoever asks what it is. */
export function rename(glyph: HTMLElement, name: string): void {
  if (glyph.getAttribute("aria-label") !== name) glyph.setAttribute("aria-label", name);
}

/* A finger can't point without pressing. So one that rests on an icon is told its name, and nothing else happens. */
let asked: HTMLElement | undefined;
let resting = 0;
const glyphUnder = ({ target }: Event) => (target as Element).closest?.<HTMLElement>(".glyph") ?? undefined;

addEventListener("pointerdown", (event) => {
  const glyph = glyphUnder(event);
  asked = undefined;
  clearTimeout(resting);
  if (!glyph || event.pointerType === "mouse") return;
  resting = window.setTimeout(() => {
    asked = glyph;
    glyph.dataset["named"] = "";
    setTimeout(() => delete glyph.dataset["named"], STAYS_MS);
  }, LONG_PRESS_MS);
});
for (const over of ["pointerup", "pointercancel"]) addEventListener(over, () => clearTimeout(resting));
addEventListener(
  "click",
  (event) => {
    if (!asked || glyphUnder(event) !== asked) return;
    asked = undefined;
    event.preventDefault();
    event.stopImmediatePropagation();
  },
  { capture: true },
);
addEventListener("contextmenu", (event) => {
  if (asked && glyphUnder(event) === asked) event.preventDefault();
});
