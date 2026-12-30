import { asSpoken } from "@yogananda/core";
import { sizeOf } from "../altar/setting.ts";
import { attend } from "../line/deeds.ts";
import type { Spoken } from "../line/spoken.ts";
import { voice } from "../line/voice.ts";
import { lineFlame } from "../notes/others.ts";
import { find, less } from "./clock.ts";
import "./letter.css";

const [FLIES_MS, FOLDS_MS, GOES_BACK_MS] = [420, 620, 460];

/** The letter as it is read: it comes up from the altar, unfolds, and goes back. */
export class Reading {
  private readonly dialog = find<HTMLDialogElement>(document, "[data-letter]");
  private readonly paper = find(this.dialog, ".paper");
  private from: HTMLElement | undefined;
  private readonly showDeeds: () => void;
  private readonly showOthers: ReturnType<typeof lineFlame>;
  private readonly told = find(this.dialog, "[data-told]");
  private leaving = 0;

  /** `line` is on it at first. `out` hears when the letter has left the altar, and when it is back. */
  constructor(
    private line: Spoken,
    private readonly out: (isOut: boolean) => void,
  ) {
    this.showDeeds = attend(find(this.dialog, ".deeds"), () => this.line, (words) => (this.told.textContent = words));
    this.showOthers = lineFlame(find(this.dialog, "[data-line]"));
    find(this.dialog, "form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.foldUp();
    });
    this.dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      this.foldUp();
    });
    this.dialog.addEventListener("click", ({ target }) => target === this.dialog && this.foldUp());
    /* However it was closed. A second Escape closes it in the browser's own way. */
    this.dialog.addEventListener("close", () => this.putBack());
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  private fill(line: Spoken, heading: string, occasion: string): void {
    this.line = line;
    find(this.dialog, "[data-who]").textContent = heading;
    const words = find(this.dialog, "[data-line]");
    words.textContent = asSpoken(line);
    words.dataset["size"] = sizeOf(line.text);
    this.showOthers(line, asSpoken(line));
    const place = find<HTMLAnchorElement>(this.dialog, "[data-from]");
    place.textContent = line.from;
    if (line.page) place.href = line.page;
    else place.removeAttribute("href");
    const note = find(this.dialog, "[data-occasion]");
    note.hidden = !occasion;
    note.textContent = occasion;
    this.told.textContent = "";
    this.showDeeds();
  }

  /** Where the letter lies on the altar, as the paper has to move and shrink to lie there. */
  private get folded(): string {
    if (!this.from) return "scale(0.4)";
    const [there, heart] = [this.from.getBoundingClientRect(), find(this.dialog, ".heart").getBoundingClientRect()];
    const paper = this.paper.getBoundingClientRect();
    const scale = there.width / paper.width;
    const [x, y] = [there.left + there.width / 2 - (paper.left + paper.width / 2), there.top + there.height / 2 - (heart.top + heart.height / 2) * scale - (paper.top + paper.height / 2) * (1 - scale)];
    return `translate(${x}px, ${y}px) scale(${scale})`;
  }

  /** `from` is the letter on the altar that was touched, if one was. */
  open(line: Spoken, heading: string, occasion: string, from?: HTMLElement): void {
    if (this.dialog.open) return;
    this.fill(line, heading, occasion);
    this.from = from;
    this.dialog.showModal();
    this.out(true);
    const { paper, dialog } = this;
    if (less.matches || !from) {
      dialog.dataset["out"] = dialog.dataset["open"] = "";
      return;
    }
    paper.style.transition = "none";
    paper.style.transform = this.folded;
    void paper.offsetWidth;
    paper.style.transition = "";
    dialog.dataset["out"] = "";
    paper.style.transform = "";
    setTimeout(() => dialog.open && (dialog.dataset["open"] = ""), FLIES_MS);
  }

  private putBack(): void {
    clearTimeout(this.leaving);
    this.leaving = 0;
    this.paper.style.transform = "";
    delete this.dialog.dataset["out"];
    delete this.dialog.dataset["open"];
    this.out(false);
    this.from?.focus({ preventScroll: true });
  }

  foldUp(): void {
    if (!this.dialog.open || this.leaving) return;
    if (this.line.voice && voice.saying === this.line.voice) voice.hush();
    const { paper, dialog } = this;
    delete dialog.dataset["open"];
    if (less.matches || !this.from) return dialog.close();
    this.leaving = window.setTimeout(() => {
      delete dialog.dataset["out"];
      const was = paper.style.transform;
      paper.style.transform = was || this.folded;
      this.leaving = window.setTimeout(() => dialog.close(), GOES_BACK_MS);
    }, FOLDS_MS);
  }
}
