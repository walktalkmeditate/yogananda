import { keep, recall } from "../altar/keep.ts";

interface Look {
  size: number;
  light: boolean;
}
const [SMALLEST, LARGEST] = [-1, 3];
const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;

/** Lets a reader choose the size of the text and the color of the page. */
export function letThemChooseTheLook(): void {
  let look = recall<Look>("reading", { size: 0, light: false });
  const lightPage = find("[data-light]");
  const show = (): void => {
    document.documentElement.dataset["size"] = String(look.size);
    document.documentElement.dataset["page"] = look.light ? "light" : "dark";
    lightPage.setAttribute("aria-pressed", String(look.light));
    find<HTMLButtonElement>("[data-smaller]").disabled = look.size === SMALLEST;
    find<HTMLButtonElement>("[data-larger]").disabled = look.size === LARGEST;
  };
  const set = (next: Partial<Look>): void => {
    look = { ...look, ...next };
    look.size = Math.max(SMALLEST, Math.min(LARGEST, look.size));
    keep("reading", look);
    show();
  };
  find("[data-smaller]").addEventListener("click", () => set({ size: look.size - 1 }));
  find("[data-larger]").addEventListener("click", () => set({ size: look.size + 1 }));
  lightPage.addEventListener("click", () => set({ light: !look.light }));

  const panel = find<HTMLDetailsElement>("[data-look]");
  addEventListener("pointerdown", ({ target }) => {
    if (!panel.contains(target as Node)) panel.open = false;
  });
  addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape" || !panel.open) return;
      panel.open = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
  show();
}
