import { breakAt, inWords, leftOf, STICK, type Stick } from "@yogananda/core";
import { keep, recall } from "./keep.ts";

/** A finger that is only scrolling past doesn't break it. The same as for picking up a flame. */
const TAKEN_AFTER_MS = 170;
const TAKEN_BY_PX = 5;
/** Its ashes lie there this long after it is out, unless they are touched. Then a new one stands in their place. */
const ASHES_MS = 30 * 60_000;
/** How tall a whole stick is, in heights of the place it stands in, and how far it leans, as a share of its height. */
const [WHOLE, LEANS] = [1.16, 0.05];
const capital = (words: string) => words[0]!.toUpperCase() + words.slice(1);

/** How the stick is drawn just now: its height, 0 to 1 of a whole one, and whether it burns or has burned out. */
export interface Standing {
  height: number;
  burns: boolean;
  out: boolean;
}

interface Given {
  /** Whether there is fire to light it with. */
  fire(): boolean;
  say(words: string): void;
  changed(): void;
}

/** The incense on the altar of five. Broken to a length and lit, it burns as long as the visitor means to sit. */
export class Incense {
  private stick = recall<Stick | null>("incense", null) ?? undefined;
  private minutes = recall("incense-length", STICK.first);
  private held: { id: number; y: number; from: number; far: number } | undefined;
  private taken = false;
  private waiting = 0;

  constructor(
    readonly element: HTMLElement,
    private readonly given: Given,
  ) {
    element.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 || this.held) return;
      this.held = { id: event.pointerId, y: event.clientY, from: this.standing().height, far: 0 };
      element.setPointerCapture(event.pointerId);
      this.waiting = window.setTimeout(() => this.take(), TAKEN_AFTER_MS);
    });
    element.addEventListener("pointermove", (event) => {
      if (this.held?.id !== event.pointerId) return;
      this.held.far = Math.max(this.held.far, Math.abs(event.clientY - this.held.y));
      if (event.pointerType !== "touch" && this.held.far > TAKEN_BY_PX) this.take();
      if (this.taken && this.held.far > TAKEN_BY_PX) this.breakTo(breakAt(this.held.from + (this.held.y - event.clientY) / this.place.whole));
    });
    element.addEventListener("pointerup", (event) => {
      if (this.held?.id !== event.pointerId) return;
      if (this.held.far <= TAKEN_BY_PX) this.touch();
      this.letGo();
    });
    element.addEventListener("pointercancel", () => this.letGo());
    element.addEventListener("touchmove", (event) => this.taken && event.cancelable && event.preventDefault(), { passive: false });
    element.addEventListener("contextmenu", (event) => event.preventDefault());
    element.addEventListener("click", (event) => event.stopPropagation());
    element.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") this.touch();
      else if (event.key === "ArrowUp" || event.key === "ArrowRight") this.lengthen(1);
      else if (event.key === "ArrowDown" || event.key === "ArrowLeft") this.lengthen(-1);
      else if (event.key === "Home") this.breakTo(STICK.least);
      else if (event.key === "End") this.breakTo(STICK.whole);
      else return;
      event.preventDefault();
    });
    this.describe();
  }

  /** To the next five minutes, up or down. */
  lengthen(way: 1 | -1): void {
    const fives = (this.standing().burns ? this.left : this.minutes) / STICK.every;
    this.breakTo((way > 0 ? Math.floor(fives) + 1 : Math.ceil(fives) - 1) * STICK.every);
  }

  private get left(): number {
    return this.stick ? leftOf(this.stick, Date.now()) : 0;
  }

  /** How long ago it went out, in seconds. Less than nothing while it burns, and nothing at all if it was never lit. */
  get outFor(): number | undefined {
    return this.stick && (Date.now() - this.stick.at) / 1000 - this.stick.minutes * 60;
  }

  standing(): Standing {
    const out = this.outFor;
    if (out === undefined || out * 1000 > ASHES_MS) return { height: this.minutes / STICK.whole, burns: false, out: false };
    return { height: this.left / STICK.whole, burns: out < 0, out: out >= 0 };
  }

  private take(): void {
    this.taken = true;
    clearTimeout(this.waiting);
  }

  private letGo(): void {
    clearTimeout(this.waiting);
    this.held = undefined;
    this.taken = false;
  }

  /** Lights it, or puts a new one where the last one burned down. */
  touch(): void {
    const { burns, out } = this.standing();
    if (burns) return this.given.say("It burns while you sit. Hold it and slide down to put it out.");
    if (out) {
      this.put(undefined);
      return this.given.say(`${capital(inWords(this.minutes))}. Touch it to light it, or hold it and slide.`);
    }
    if (!this.given.fire()) return;
    this.put({ at: Date.now(), minutes: this.minutes });
    this.given.say(`It burns for ${inWords(this.minutes)}. Then the light rises.`);
  }

  private breakTo(minutes: number): void {
    const { burns } = this.standing();
    if (burns && minutes === 0) {
      this.put(undefined);
      this.letGo();
      return this.given.say("It’s out.");
    }
    const kept = Math.min(STICK.whole, Math.max(STICK.least, minutes));
    if (burns) {
      /* A stick can only be broken shorter. */
      if (kept >= this.left) return;
      this.put({ at: Date.now(), minutes: kept });
    } else {
      if (kept === this.minutes && !this.standing().out) return;
      this.minutes = kept;
      keep("incense-length", kept);
      this.put(undefined);
    }
    navigator.vibrate?.(4);
    this.given.say(`${capital(inWords(kept))}.${burns ? "" : " Touch it to light it."}`);
  }

  private put(stick: Stick | undefined): void {
    this.stick = stick;
    keep("incense", stick ?? null);
    this.describe();
    this.given.changed();
  }

  /** What someone who can't see how tall it stands is told. */
  describe(): void {
    const { burns, out } = this.standing();
    this.element.ariaValueNow = String(Math.round(burns ? this.left : this.minutes));
    this.element.ariaValueText = burns ? `Burning, with ${inWords(this.left)} left` : out ? "Burned out" : `${capital(inWords(this.minutes))}, not lit`;
  }

  /** Where it stands and how tall a whole one is, in the window's own pixels. */
  get place(): { x: number; y: number; whole: number; leans: number } {
    const { left, width, bottom, height } = this.element.getBoundingClientRect();
    return { x: left + width / 2, y: bottom, whole: height * WHOLE, leans: LEANS };
  }
}
