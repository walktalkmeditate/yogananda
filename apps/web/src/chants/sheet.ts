import { USUAL_SILENCE } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { find } from "../place/clock.ts";

/** The sheet the chants are chosen from. `chosen` hears which one, and how many minutes of silence follow it. */
export class ChantSheet {
  private readonly dialog = find<HTMLDialogElement>(document, "[data-chants]");

  constructor(chosen: (id: string, title: string, minutes: number) => void) {
    const { dialog } = this;
    const silence = find<HTMLSelectElement>(dialog, "[data-silence]");
    silence.value = String(recall("silence", USUAL_SILENCE));
    silence.addEventListener("change", () => keep("silence", Number(silence.value)));
    for (const button of dialog.querySelectorAll<HTMLElement>("[data-chant]"))
      button.addEventListener("click", () => {
        chosen(button.dataset["chant"]!, find(button, "span").textContent, Number(silence.value));
        dialog.close();
      });
    dialog.addEventListener("click", ({ target }) => target === dialog && dialog.close());
  }

  open(): void {
    this.dialog.showModal();
  }
}
