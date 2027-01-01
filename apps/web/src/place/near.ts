import { inWords, MOST_BETWEEN, type Ring, RINGS, STICK } from "@yogananda/core";
import { takesInHand } from "../altar/stick.ts";
import type { Sitting, Which } from "../altar/incense.ts";
import { NEAR } from "../altar/near.ts";
import { rename } from "../icons/names.ts";
import { room } from "../scenes/room.ts";
import type { Bells } from "../sound/bells.ts";
import { type Incense, TALL } from "../world/incense.ts";
import type { Stage } from "../world/stage.ts";
import { type Drift, nearTo, partWay, seenAtRest, seenWhile } from "../world/window-camera.ts";
import { find, less, smooth } from "./clock.ts";

/** In seconds: how long the way there takes, and the way back. */
const [COMES_S, GOES_S] = [1.5, 1.35];
/** How much is seen around the incense, in the height of a whole stick, and how high its foot stands in the window, as a share of it. */
const SEEN = { wide: { tall: 1.66, foot: 0.27 }, upright: { tall: 2.3, foot: 0.34 } };
/** How long the name of a bell stays, and so for how long a second touch means that another one is wanted. */
const NAMED_MS = 3200;
/** How long someone sees the stick catch fire before the view goes back to the altar. */
const CATCHES_MS = 900;
const TIP_PX = 46;
/** How tall a whole stick is where nothing can be drawn, in window heights. */
const PLAIN_TALL = 0.44;
const NAMES: Record<Ring, string> = { temple: "Temple bell", yoga: "Yoga chime", clear: "Clear ring", burma: "Burma bell", echo: "Echo chime" };
const NO_BELL = "No bell";

interface Page {
  stage(): Stage | undefined;
  /** Lights it, and the lamps too if they still wait. */
  light(): void;
  putOut(): void;
  /** Something about it has changed. */
  changed(): void;
}

/** The incense seen from near, where its length and its bells are set. */
export class Near {
  private along = 0;
  private isWanted = false;
  private full: Drift | undefined;
  private readonly root = document.documentElement;
  private readonly view: HTMLElement;
  private readonly grip: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly slide: HTMLElement;
  private readonly hung: HTMLElement[];
  /** The bells whose names are there now, each with what will take it away. */
  private readonly named = new Map<HTMLElement, number>();
  private cameFrom: HTMLElement | undefined;
  private pushed = false;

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
      this.changed();
    });
    this.view.querySelector("[data-between]")?.addEventListener("click", () => this.hangMore());
    this.hung.forEach((button, i) => button.addEventListener("click", () => this.touch(button, i)));
    this.view.addEventListener("click", (event) => event.stopPropagation());
    find(document, "[data-far]").addEventListener("click", () => this.goBack());
    addEventListener("popstate", () => (location.hash === NEAR ? this.set(true) : this.set(false)));
    addEventListener("keydown", (event) => event.key === "Escape" && this.isWanted && !document.querySelector("dialog[open]") && this.goBack());
  }

  /** A copy of the site without the recordings has no bells to hang. */
  get hasBells(): boolean {
    return "bells" in this.view.dataset;
  }

  /** Whether the view is there, or on its way. */
  get isHere(): boolean {
    return this.isWanted || this.along > 0;
  }

  come(): void {
    if (this.isWanted) return;
    this.pushed = location.hash !== NEAR;
    if (this.pushed) history.pushState(history.state, "", NEAR);
    this.set(true);
  }

  /** By the browser's own way back, if that is how someone came. */
  goBack(): void {
    if (!this.isWanted) return;
    if (this.pushed) return history.back();
    history.replaceState(history.state, "", location.pathname);
    this.set(false);
  }

  private set(isWanted: boolean): void {
    if (this.isWanted === isWanted) return;
    this.isWanted = isWanted;
    if (isWanted) {
      /* Only somebody who goes by the keyboard has a place on the page that is theirs. */
      this.cameFrom = document.querySelector<HTMLElement>(":focus-visible") ?? undefined;
      void this.bells.bring({ ...this.sitting.setting, between: 1 });
      this.view.hidden = false;
      this.root.dataset["near"] = "";
      this.describe();
    } else {
      this.pushed = false;
      this.root.dataset["near"] = "";
    }
    if (less.matches || !this.page.stage()) this.step(Infinity);
    this.page.changed();
  }

  /** How tall a whole stick is seen, in pixels. */
  private get whole(): number {
    const incense = this.incense;
    return incense && this.full ? (TALL / this.seen.tall) * innerHeight : innerHeight * PLAIN_TALL;
  }

  private get seen(): { tall: number; foot: number } {
    return innerWidth / innerHeight > 0.8 ? SEEN.wide : SEEN.upright;
  }

  private get incense(): Incense | undefined {
    return this.page.stage()?.world("altar")?.stand.incense;
  }

  /** Moves the view on, and lays the places to touch over what is drawn. */
  step(seconds: number): void {
    const to = this.isWanted ? 1 : 0;
    if (this.along === to && !to && this.view.hidden) return;
    const way = seconds / (to ? COMES_S : GOES_S);
    this.along = to ? Math.min(1, this.along + way) : Math.max(0, this.along - way);
    const stage = this.page.stage();
    const world = stage?.world("altar");
    const incense = this.incense;
    if (stage && world && incense) {
      const { position, scale } = incense.group;
      const { tall, foot } = this.seen;
      this.full = nearTo({ x: position.x, y: position.y + (0.5 - foot) * tall * scale.y, z: position.z }, tall * scale.y, world.eye);
      stage.near = this.along ? partWay(this.full, smooth(this.along)) : undefined;
      const [near, { eye }, wide] = [stage.near, world, innerWidth / innerHeight];
      room.lens = near && ((x, y) => {
        const at = seenAtRest({ x: x / innerHeight - wide / 2, y: 0.5 - y / innerHeight }, position.z, eye, wide, near);
        return [at.x + wide / 2, 0.5 - at.y];
      });
    }
    if (to && this.along === to && this.root.dataset["near"] !== "here") {
      this.root.dataset["near"] = "here";
      if (this.cameFrom) this.grip.focus({ preventScroll: true });
    }
    if (!this.along) {
      this.view.hidden = true;
      delete this.root.dataset["near"];
      /* What is out of sight can't be given the focus, so it waited until now. */
      this.cameFrom?.focus({ preventScroll: true });
      return;
    }
    this.lay();
  }

  private lay(): void {
    const stage = this.page.stage();
    const world = stage?.world("altar");
    const { incense } = this;
    const put = (one: HTMLElement | undefined, x: number, y: number): void => {
      if (one) one.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    };
    if (stage?.near && world && incense) {
      const { near } = stage;
      const seen = (place: { x: number; y: number; z: number }): [x: number, y: number] => {
        const at = seenWhile(place, world.now, innerWidth / innerHeight, near);
        return [at.x * innerHeight + innerWidth / 2, (0.5 - at.y) * innerHeight];
      };
      const [x, y] = seen(incense.tip());
      put(this.tip, x, y);
      put(this.slide, x - 42, y);
      incense.bells().forEach((bell, i) => put(this.buttonOf(i), ...seen(bell)));
    } else this.layPlain(put);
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
    this.sitting.bells.forEach(({ stick, height, onCup }, i) => put(this.buttonOf(i), across(stick) + 24, onCup ? foot + 20 : foot - height * whole + 12));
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
    this.changed();
  }

  private light(): void {
    if (this.sitting.burns) return;
    if (this.sitting.isOut) this.sitting.clear();
    /* Whoever lights it has seen how it is set. */
    this.sitting.set({});
    this.slide.hidden = true;
    this.page.light();
    this.changed();
    setTimeout(() => this.goBack(), CATCHES_MS);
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

  /** Says in words what can't be seen, and how long it is. */
  describe(): void {
    const { sitting } = this;
    const { minutes, between, first, through, last } = sitting.setting;
    const words = sitting.burns ? `${inWords(sitting.left)} left` : inWords(minutes);
    const length = find(this.view, "[data-length]");
    const said = words[0]!.toUpperCase() + words.slice(1);
    if (length.textContent !== said) length.textContent = said;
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
