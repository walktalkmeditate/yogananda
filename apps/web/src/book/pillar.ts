import { placeIn } from "@yogananda/core";
import { SmallLamp } from "../lamps/small.ts";
import { keptChapters } from "./keeping.ts";
import { place, saints } from "./kept.ts";

const lamps = [...document.querySelectorAll<HTMLCanvasElement>("[data-lamp]")].map((canvas) => {
  const chapter = Number(canvas.dataset["lamp"]);
  return { chapter, lamp: new SmallLamp(canvas, 1.35, false), words: document.querySelector<HTMLElement>(`[data-of="${chapter}"]`)! };
});

function show(): void {
  const lit = new Set(saints());
  for (const { chapter, lamp, words } of lamps) {
    lamp.set(lit.has(chapter));
    words.toggleAttribute("data-lit", lit.has(chapter));
    words.textContent = lit.has(chapter) ? words.textContent!.replace("A lamp for", "You lit a lamp for") : words.textContent;
  }
  const at = placeIn(place()?.at ?? "");
  if (!at) return;
  const goOn = document.querySelector<HTMLAnchorElement>("[data-go-on]")!;
  goOn.href = `/book/${at.chapter}/#${at.anchor}`;
  goOn.querySelector("[data-words]")!.textContent = `Go on reading in chapter ${at.chapter}`;
}
/** Without a signal, only these can be heard. */
async function showKept(): Promise<void> {
  const kept = new Set(await keptChapters());
  for (const heard of document.querySelectorAll<HTMLElement>("[data-heard]"))
    heard.textContent = kept.has(Number(heard.dataset["heard"])) ? "Read aloud, kept here" : "Read aloud";
}
addEventListener("pageshow", () => void showKept());
for (const change of ["storage", "pageshow"]) addEventListener(change, show);
show();
