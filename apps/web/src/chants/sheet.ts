import { USUAL_SILENCE } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { Choice, letItClose } from "../controls/choice.ts";
import { find } from "../place/clock.ts";

/** The sheet the chants are chosen from. `chosen` hears which one, and how many minutes of silence follow it. */
export class ChantSheet {
  private readonly dialog = find<HTMLDialogElement>(document, "[data-chants]");

  constructor(chosen: (id: string, title: string, minutes: number) => void) {
    const { dialog } = this;
    const shown = find(dialog, "[data-silence-shown]");
    const silence = new Choice(find(dialog, "[data-choices=silence]"), (minutes) => {
      keep("silence", Number(minutes));
      shown.textContent = silence.words;
    });
    silence.value = String(recall("silence", USUAL_SILENCE));
    shown.textContent = silence.words;
    letItClose(find<HTMLDetailsElement>(dialog, "[data-opens=silence]"));
    for (const button of dialog.querySelectorAll<HTMLElement>("[data-chant]"))
      button.addEventListener("click", () => {
        chosen(button.dataset["chant"]!, find(button, "[data-title]").textContent, Number(silence.value));
        dialog.close();
      });
    dialog.addEventListener("click", ({ target }) => target === dialog && dialog.close());
  }

  open(): void {
    this.dialog.showModal();
  }
}
