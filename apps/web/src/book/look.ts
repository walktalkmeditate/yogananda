import { keep, recall } from "../altar/keep.ts";
import { Choice, letItClose } from "../controls/choice.ts";

interface Look {
  size: number;
  light: boolean;
}
const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** Lets a reader choose the size of the text and the color of the page. */
export function letThemChooseTheLook(): void {
  let look = recall<Look>("reading", { size: 0, light: false });
  const show = (): void => {
    document.documentElement.dataset["size"] = String(look.size);
    document.documentElement.dataset["page"] = look.light ? "light" : "dark";
  };
  const set = (next: Partial<Look>): void => {
    look = { ...look, ...next };
    keep("reading", look);
    show();
  };
  new Choice(find("[data-choices=size]"), (size) => set({ size: Number(size) })).value = String(look.size);
  new Choice(find("[data-choices=page]"), (page) => set({ light: page === "light" })).value = look.light ? "light" : "dark";
  letItClose(find<HTMLDetailsElement>("[data-look]"));
  show();
}
