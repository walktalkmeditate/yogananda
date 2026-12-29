import type { Left } from "@yogananda/core";
import { drawingOf, PLAIN } from "./signs.ts";

/** One offering as everyone reads it: its sign, its words, and who left it. */
export function leftBy({ words, name, sign }: Pick<Left, "words" | "name" | "sign">): HTMLElement {
  const one = document.createElement("div");
  one.className = "left-here";
  one.innerHTML = `<span aria-hidden="true"></span><p data-words></p><p data-name></p>`;
  one.querySelector("[data-words]")!.textContent = words;
  one.querySelector("[data-name]")!.textContent = name;
  void drawingOf(sign).then((drawing) => (one.querySelector("span")!.innerHTML = drawing ?? PLAIN.drawing));
  return one;
}
