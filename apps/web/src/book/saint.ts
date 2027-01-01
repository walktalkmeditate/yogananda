import { SmallLamp } from "../lamps/small.ts";
import { keepSaints, saints } from "./kept.ts";
import type { Leaf } from "./leaf.ts";

/** The lamp at the end of a chapter, for the saint it tells of. What this returns lights it. */
export function saintOf({ main, number }: Leaf): () => void {
  const saint = main.querySelector<HTMLElement>("[data-saint]");
  if (!saint) return () => undefined;
  const find = <T extends HTMLElement>(selector: string) => saint.querySelector<T>(selector)!;
  const isLit = (): boolean => saints().includes(number);
  const lamp = new SmallLamp(find("[data-saint-lamp]"), 3, isLit());

  const show = (): void => {
    if (!isLit()) return;
    find("[data-saint-words]").textContent = `You lit a lamp for ${saint.dataset["saint"]}.`;
    find("[data-light-saint]").hidden = true;
    find("[data-see-lamps]").hidden = false;
  };
  const light = (): void => {
    if (isLit()) return;
    keepSaints([...saints(), number]);
    lamp.set(true);
    show();
  };
  find("[data-light-saint]").addEventListener("click", () => {
    light();
    find("[data-see-lamps]").focus();
  });
  show();
  return light;
}
