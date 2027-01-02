import { inWords, MOST_BETWEEN, type Ring, RINGS, STICK } from "@yogananda/core";
import { takesInHand } from "../altar/stick.ts";
import type { Sitting, Which } from "../altar/incense.ts";
import { NEAR } from "../altar/near.ts";
import { rename } from "../icons/names.ts";
import type { Bells } from "../sound/bells.ts";
import { type Incense, TALL } from "../world/incense.ts";
import type { Stage } from "../world/stage.ts";
import { Approach } from "./approach.ts";
import { find } from "./clock.ts";

/** How much is seen around the incense, in the height of a whole stick, and how high its foot stands in the window, as a share of it. */
const SEEN = { wide: { tall: 1.66, foot: 0.27 }, upright: { tall: 2.3, foot: 0.34 } };
/** How long the name of a bell stays, and so for how long a second touch means that another one is wanted. */
const NAMED_MS = 3200;
/** How long someone sees the stick catch fire before the view goes back to the altar. */
const CATCHES_MS = 900;
const TIP_PX = 46;
/** How long what the small lamp means is there to read, and how far beside the incense it is touched where nothing can be drawn. */
const TOLD_MS = 7000;
const PLAIN_BESIDE = 96;
const TOGETHER = { lit: "Your lamp burns with those of everyone who sits now. Nobody learns who, or where.", out: "You sit by yourself." };
/** How tall a whole stick is where nothing can be drawn, in window heights. */
const PLAIN_TALL = 0.44;
const NAMES: Record<Ring, string> = { temple: "Temple bell", yoga: "Yoga chime", clear: "Clear ring", burma: "Burma bell", echo: "Echo chime" };
const NO_BELL = "No bell";

interface Page {
  stage(): Stage | undefined;
  /** Lights it, and the lamps too if they still wait. */
  light(): void;
  putOut(): void;
  /** Whether the small lamp beside it burns, and lights it or puts it out. */
  isTogether(): boolean;
  sitTogether(on: boolean): void;
  /** Something about it has changed. */
  changed(): void;
}

/** The incense seen from near, where its length and its bells are set. */
export class Near {
  private readonly way: Approach;
  private readonly view: HTMLElement;
  private readonly grip: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly slide: HTMLElement;
  private readonly lamp: HTMLElement;
  private readonly length: HTMLElement;
  /** Until when something else is said there than how long the stick is. */
  private saysUntil = 0;
  private readonly hung: HTMLElement[];
  /** The bells whose names are there now, each with what will take it away. */
  private readonly named = new Map<HTMLElement, number>();

  constructor(
    section: HTMLElement,
    private readonly sitting: Sitting,
    private readonly bells: Bells,
    private readonly page: Page,
  ) {
    this.view = find(section, "[data-near-view]");
    this.grip = find(this.view, "[data-grip]");
    this.tip = find(this.view, "[data-tip]");
    this.slide = find(this.view, "[data-slide]");
    this.lamp = find(this.view, "[data-together]");
    this.length = find(this.view, "[data-length]");
    this.hung = [...this.view.querySelectorAll<HTMLElement>("[data-hung]")];
    this.slide.hidden = sitting.isSet;

    takesInHand(this.grip, {
      whole: () => this.whole,
      minutes: () => (sitting.burns ? sitting.left : sitting.setting.minutes),
      next: (way) => sitting.next(way),
      slid: (minutes) => this.slid(minutes),
      tapped: (x, y) => {
        const { left, top, width } = this.tip.getBoundingClientRect();
        if (Number.isNaN(x) || Math.hypot(x - left - width / 2, y - top - width / 2) < TIP_PX) this.light();
      },
    });
    for (const way of ["[data-tip]", "[data-light]"]) find(this.view, way).addEventListener("click", () => this.light());
    find(this.view, "[data-put-out]").addEventListener("click", () => {
      page.putOut();
      this.set();
    });
    this.view.querySelector("[data-between]")?.addEventListener("click", () => this.hangMore());
    this.hung.forEach((button, i) => button.addEventListener("click", () => this.touch(button, i)));
    this.lamp.addEventListener("click", () => this.touchLamp());
    this.way = new Approach({
      view: this.view,
      hash: NEAR,
      stage: () => page.stage(),
      first: this.grip,
      sight: ({ stand: { incense } }) => {
        if (!incense) return undefined;
        const { position, scale } = incense.group;
        const { tall, foot } = this.seen;
        return { x: position.x, y: position.y + (0.5 - foot) * tall * scale.y, z: position.z, tall: tall * scale.y };
      },
      comes: () => {
        void bells.bring({ ...sitting.setting, between: 1 });
        this.describe();
      },
      moved: () => this.lay(),
      changed: () => page.changed(),
    });
  }

  /** A copy of the site without the recordings has no bells to hang. */
  get hasBells(): boolean {
    return "bells" in this.view.dataset;
  }

  get isHere(): boolean {
    return this.way.isHere;
  }

  come(): void {
    this.way.come();
  }

  step(seconds: number): void {
    this.way.step(seconds);
  }

  /** How tall a whole stick is seen, in pixels. */
  private get whole(): number {
    const incense = this.incense;
    return incense && this.way.isDrawn ? (TALL / this.seen.tall) * innerHeight : innerHeight * PLAIN_TALL;
  }

  private get seen(): { tall: number; foot: number } {
    return innerWidth / innerHeight > 0.8 ? SEEN.wide : SEEN.upright;
  }

  private get incense(): Incense | undefined {
    return this.page.stage()?.world("altar")?.stand.incense;
  }

  /** Lays the places to touch over what is drawn. */
  private lay(): void {
    const { incense } = this;
    const put = (one: HTMLElement | undefined, x: number, y: number): void => {
      if (one) one.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    const tip = incense && this.way.seen(incense.tip());
    if (!incense || !tip) return this.layPlain(put);
    const [x, y] = tip;
    put(this.tip, x, y);
    put(this.slide, x - 42, y);
    const { at, size } = incense.lamp();
    put(this.lamp, ...this.way.seen(at.setY(at.y + size * 0.3))!);
    incense.bells().forEach((bell, i) => put(this.buttonOf(i), ...this.way.seen(bell)!));
  }

  /** The same without a world that is drawn: the sticks are lines, and the bells their names. */
  private layPlain(put: (one: HTMLElement | undefined, x: number, y: number) => void): void {
    const [foot, whole] = [innerHeight * 0.66, innerHeight * PLAIN_TALL];
    const { heights, burning } = this.sitting.standing;
    const across = (stick: number): number => innerWidth * 0.4 + stick * 26;
    this.view.querySelectorAll<HTMLElement>("[data-plain]").forEach((one, i) => {
      one.style.height = `${(heights[i] ?? 0) * whole}px`;
      put(one, across(i) - 2, foot - innerHeight);
    });
    const tip = foot - (heights[burning] ?? 0) * whole;
    put(this.tip, across(burning), tip);
    put(this.slide, across(burning) - 42, tip);
    put(this.lamp, across(0) - PLAIN_BESIDE, foot);
    this.sitting.bells.forEach(({ stick, height, onCup }, i) => put(this.buttonOf(i), across(stick) + 24, onCup ? foot + 20 : foot - height * whole + 12));
  }

  private touchLamp(): void {
    const on = !this.page.isTogether();
    this.page.sitTogether(on);
    navigator.vibrate?.(on ? 12 : 4);
    this.saysUntil = performance.now() + TOLD_MS;
    this.length.textContent = on ? TOGETHER.lit : TOGETHER.out;
    this.length.toggleAttribute("data-told", true);
    setTimeout(() => this.describe(), TOLD_MS);
    this.changed();
  }

  /** The button of each bell that hangs there. The ones on the way have as many buttons as there can be. */
  private buttonOf(bell: number): HTMLElement | undefined {
    const last = this.sitting.bells.length - 1;
    return bell === last ? this.hung.at(-1) : this.hung[bell];
  }

  private slid(minutes: number): void {
    const { sitting } = this;
    const fives = Math.round(minutes / STICK.every) * STICK.every;
    if (sitting.burns) {
      if (fives >= sitting.left || fives < STICK.least) return;
      sitting.shorten(fives);
      this.bells.begin(sitting.setting, sitting.lit!);
    } else {
      if (sitting.isOut) sitting.clear();
      const kept = Math.min(STICK.most, Math.max(STICK.least, fives));
      if (kept === sitting.setting.minutes) return;
      sitting.set({ minutes: kept });
    }
    this.slide.hidden = true;
    navigator.vibrate?.(4);
    this.set();
  }

  private light(): void {
    if (this.sitting.burns) return;
    if (this.sitting.isOut) this.sitting.clear();
    /* Whoever lights it has seen how it is set. */
    this.sitting.set({});
    this.slide.hidden = true;
    this.page.light();
    this.set();
    setTimeout(() => this.way.goBack(), CATCHES_MS);
  }

  /** None, one, two or three on the way, and then none again. */
  private hangMore(): void {
    const between = (this.sitting.setting.between + 1) % (MOST_BETWEEN + 1);
    this.sitting.set({ between });
    if (between) this.hear(this.hung[between]!, between, this.sitting.setting.through);
    this.changed();
  }

  /** A touch lets a bell be heard. Another, while its name is still there, hangs the next one in its place. */
  private touch(button: HTMLElement, i: number): void {
    const which = button.dataset["hung"] as Which;
    const now = this.sitting.setting[which];
    if (!this.sitting.burns && (this.named.has(button) || !now)) {
      const all: (Ring | undefined)[] = which === "through" ? [...RINGS] : [...RINGS, undefined];
      this.sitting.change(which, all[(all.indexOf(now) + 1) % all.length]);
      this.changed();
    }
    this.hear(button, which === "last" ? this.sitting.bells.length - 1 : i, this.sitting.setting[which]);
  }

  private hear(button: HTMLElement, bell: number, ring: Ring | undefined): void {
    clearTimeout(this.named.get(button));
    button.dataset["heard"] = "";
    this.named.set(button, window.setTimeout(() => {
      delete button.dataset["heard"];
      this.named.delete(button);
    }, NAMED_MS));
    this.sitting.touched(bell);
    if (ring) void this.bells.hear(ring);
  }

  private changed(): void {
    this.describe();
    this.page.changed();
  }

  /** Whoever sets the stick wants to see how long it is. */
  private set(): void {
    this.saysUntil = 0;
    this.changed();
  }

  /** Says in words what can't be seen, and how long it is. */
  describe(): void {
    const { sitting } = this;
    const { minutes, between, first, through, last } = sitting.setting;
    const words = sitting.burns ? `${inWords(sitting.left)} left` : inWords(minutes);
    const said = words[0]!.toUpperCase() + words.slice(1);
    if (performance.now() >= this.saysUntil && this.length.textContent !== said) {
      this.length.textContent = said;
      this.length.removeAttribute("data-told");
    }
    this.lamp.ariaPressed = String(this.page.isTogether());
    this.grip.ariaValueNow = String(Math.round(sitting.burns ? sitting.left : minutes));
    this.grip.ariaValueText = sitting.inWords;
    for (const way of ["[data-tip]", "[data-light]"]) find(this.view, way).hidden = sitting.burns;
    find(this.view, "[data-put-out]").hidden = !sitting.burns;
    find(this.view, "[data-to-sky]").hidden = !sitting.hasSky;
    const more = this.view.querySelector<HTMLElement>("[data-between]");
    if (more) {
      more.hidden = sitting.burns;
      rename(more, ["Hang a bell on the way", "Hang two on the way", "Hang three on the way", "Take the bells on the way off"][between]!);
    }
    const when = { first: "As you begin", through: "On the way", last: "At the end" };
    this.hung.forEach((button, i) => {
      const which = button.dataset["hung"] as Which;
      const ring = { first, through, last }[which];
      button.hidden = which === "through" && i > sitting.bells.length - 2;
      const name = ring ? NAMES[ring] : NO_BELL;
      find(button, ".name").textContent = name;
      button.setAttribute("aria-label", `${when[which]}: ${name.toLowerCase()}`);
    });
  }
}
