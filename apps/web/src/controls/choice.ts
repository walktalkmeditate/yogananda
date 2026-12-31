/** How long the flame is seen by what was chosen before the dark closes over it. */
const SEEN_MS = 480;

/** A few to choose from, one of which holds. `chosen` hears of another one. */
export class Choice {
  private readonly all: HTMLInputElement[];

  constructor(
    private readonly choices: HTMLElement,
    chosen: (value: string) => void,
  ) {
    this.all = [...choices.querySelectorAll("input")];
    choices.addEventListener("change", () => {
      this.moveFlame();
      chosen(this.value);
    });
  }

  private get at(): number {
    return Math.max(0, this.all.findIndex(({ checked }) => checked));
  }

  get value(): string {
    return this.all[this.at]!.value;
  }

  /** Shows another one, without telling anyone. */
  set value(value: string) {
    const one = this.all.find((other) => other.value === value) ?? this.all[0]!;
    one.checked = true;
    this.moveFlame();
  }

  /** The words of the one that holds. */
  get words(): string {
    return this.all[this.at]!.parentElement!.textContent!.trim();
  }

  private moveFlame(): void {
    this.choices.style.setProperty("--at", String(this.at));
  }
}

/** Opens a panel of choices onto the one that holds, and closes it after one is touched, by Escape, and by a touch elsewhere. */
export function letItClose(details: HTMLDetailsElement): void {
  const close = (): void => void (details.open = false);
  details.addEventListener("toggle", () => details.open && details.querySelector<HTMLElement>(":checked")?.focus({ preventScroll: true }));
  /* Arrow keys try one after another, so only a touch or Enter ends the choosing. */
  details.addEventListener("click", ({ target }) => {
    const words = target as Element;
    if (words.closest("label") && !(words instanceof HTMLInputElement)) setTimeout(close, SEEN_MS);
  });
  addEventListener("pointerdown", ({ target }) => {
    if (!details.contains(target as Node)) close();
  });
  addEventListener(
    "keydown",
    (event) => {
      const at = event.target as Element;
      const chose = event.key === "Enter" && at.matches("input") && details.contains(at);
      if (!details.open || !(event.key === "Escape" || chose)) return;
      close();
      details.querySelector("summary")!.focus();
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true },
  );
}
