import { PRAYER } from "../altar/near.ts";
import type { Phone } from "../phone/phone.ts";
import type { PlaceWorld } from "../world/place-world.ts";
import type { Stage } from "../world/stage.ts";
import { Approach } from "./approach.ts";
import { find, less } from "./clock.ts";

/** How much is seen around the flower, in its own widths, on a wide window and on an upright one. */
const TALL = { wide: 1.5, upright: 2.1 };
/** A letter takes this long into its heart, and the last one sets out this long after the first at most. */
const [SINKS_MS, ALL_LEAVE_MS] = [1500, 2600];
const LETTER_MS = 55;
/** How long the flower is seen with them before the view goes back. */
const RESTS_MS = 1900;
/** Without anything after it, a line that somebody has just begun would be none. */
const ENDS = "\u200b";
const ENDS_A_LINE = ["insertLineBreak", "insertParagraph"];
const KEYBOARD_GOES_MS = 1000;
/** How much light its heart gives when a word is written, and how fast that fades. */
const [ANSWERS, FADES_S] = [0.3, 0.7];

interface Page {
  /** In an app, the phone. */
  phone: Phone | undefined;
  stage(): Stage | undefined;
  /** The flower has them. */
  given(): void;
  changed(): void;
}

/** A few words that somebody gives to the flower of the day. They become light in its heart. They are never kept, and never leave this page. */
export class Prayer {
  private readonly way: Approach;
  private readonly view: HTMLElement;
  private readonly field: HTMLTextAreaElement;
  private readonly sinks: HTMLElement;
  /** How much light is in the heart because of what happens just now. */
  private answer = 0;
  /** The words that are on their way into it, and then the moment that the view rests there. */
  private giving: { rests?: number } | undefined;
  private keyboardGoes = 0;

  constructor(
    section: HTMLElement,
    private readonly page: Page,
  ) {
    this.view = find(section, "[data-prayer-view]");
    this.field = find(this.view, "[data-heart]");
    this.sinks = find(this.view, "[data-sinks]");
    this.way = new Approach({
      view: this.view,
      hash: PRAYER,
      stage: () => page.stage(),
      first: this.field,
      sight: (altar) => this.sight(altar),
      comes: () => {
        this.layKeyboardOver(true);
        this.field.focus({ preventScroll: true });
      },
      goes: () => this.leave(),
      moved: () => undefined,
      changed: () => page.changed(),
    });
    this.field.addEventListener("input", () => {
      this.copy();
      this.answer = Math.min(1, this.answer + ANSWERS);
      page.changed();
    });
    /* A phone's keyboard doesn't always say which key it was, but it always says that a line should end. */
    this.field.addEventListener("beforeinput", (event) => {
      if (!ENDS_A_LINE.includes(event.inputType) && event.data !== "\n") return;
      event.preventDefault();
      this.give();
    });
    find(this.view, "[data-words]").addEventListener("submit", (event) => {
      event.preventDefault();
      this.give();
    });
  }

  get isHere(): boolean {
    return this.way.isHere;
  }

  /** How near the view is to the flower, 0 to 1, and how much light its heart has from what is said to it. */
  get now(): { near: number; light: number } {
    return { near: this.way.along, light: this.answer };
  }

  come(): void {
    this.way.come();
  }

  step(seconds: number): void {
    this.answer *= Math.exp(-seconds / FADES_S);
    this.way.step(seconds);
  }

  /** The altar stays as it is behind the words, and isn't laid out anew for a keyboard that comes, or is still going. */
  private layKeyboardOver(isOver: boolean): void {
    clearTimeout(this.keyboardGoes);
    if (isOver) return this.page.phone?.layKeyboardOver(true);
    this.keyboardGoes = window.setTimeout(() => this.page.phone?.layKeyboardOver(false), KEYBOARD_GOES_MS);
  }

  /** Whoever goes back without giving them takes their words along. Those that are on their way have been given. */
  private leave(): void {
    const { giving } = this;
    this.giving = undefined;
    this.field.blur();
    this.layKeyboardOver(false);
    if (giving && giving.rests === undefined) this.page.given();
    clearTimeout(giving?.rests);
    this.field.value = "";
    this.sinks.replaceChildren();
    delete this.view.dataset["sinking"];
    /* A still page has no time for it to fade in. */
    if (less.matches) this.answer = 0;
  }

  private sight({ stand }: PlaceWorld): { x: number; y: number; z: number; tall: number } | undefined {
    const heart = stand.heart;
    if (!heart) return undefined;
    const head = parseFloat(getComputedStyle(find(this.view, "[data-plain-flower]")).top) / innerHeight;
    const tall = heart.wide * (innerWidth / innerHeight > 0.8 ? TALL.wide : TALL.upright);
    return { ...heart, y: heart.y - (0.5 - head) * tall, tall };
  }

  /** Lays the same words under the field, letter by letter. A line breaks between two words, as it does in the field. */
  private copy(): void {
    const words = this.field.value.split(/(\s+)/).map((word) => {
      if (!word.trim()) return word;
      const whole = document.createElement("span");
      whole.append(
        ...[...new Intl.Segmenter().segment(word)].map(({ segment }) => {
          const letter = document.createElement("i");
          letter.textContent = segment;
          return letter;
        }),
      );
      return whole;
    });
    this.sinks.replaceChildren(...words, ENDS);
  }

  private give(): void {
    if (this.giving) return;
    if (!this.field.value.trim()) return this.way.goBack();
    this.copy();
    this.field.value = "";
    this.field.blur();
    this.view.dataset["sinking"] = "";
    const giving: { rests?: number } = (this.giving = {});
    const letters = [...this.sinks.querySelectorAll("i")];
    const last = Math.min(ALL_LEAVE_MS, letters.length * LETTER_MS);
    const into = this.heartOnPage();
    const sunk = letters.map((letter, i) => {
      const { left, top, width, height } = letter.getBoundingClientRect();
      const [x, y] = [into.x - left - width / 2, into.y - top - height / 2];
      const aside = Math.sin(i * 2.4) * 26;
      const leaves = (last * i) / letters.length;
      const steps = less.matches
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { transform: "none", opacity: 1, filter: "blur(0)" },
            { transform: `translate(${x * 0.3 + aside}px, ${y * 0.34}px) scale(0.8)`, opacity: 1, filter: "blur(0.6px)", offset: 0.45 },
            { transform: `translate(${x}px, ${y}px) scale(0.1)`, opacity: 0.9, filter: "blur(2px)", offset: 0.97 },
            { transform: `translate(${x}px, ${y}px) scale(0.1)`, opacity: 0, filter: "blur(2px)" },
          ];
      const sinking = letter.animate(steps, { duration: SINKS_MS, delay: less.matches ? 0 : leaves, easing: "cubic-bezier(0.5, 0, 0.7, 1)", fill: "both" });
      return sinking.finished.then(() => {
        if (this.giving === giving && !less.matches) this.answer = Math.min(1, this.answer + Math.max(0.12, 1.6 / letters.length));
      });
    });
    void Promise.all(sunk)
      .catch(() => undefined)
      .then(() => {
        if (this.giving !== giving) return;
        this.page.given();
        navigator.vibrate?.(12);
        giving.rests = window.setTimeout(() => this.way.goBack(), RESTS_MS);
      });
  }

  /** Where its heart is seen, in pixels. */
  private heartOnPage(): { x: number; y: number } {
    const heart = this.page.stage()?.world("altar")?.stand.heart;
    const seen = heart && this.way.seen(heart);
    if (seen) return { x: seen[0], y: seen[1] };
    const { left, top, width, height } = find(this.view, "[data-plain-flower]").getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2 };
  }
}
