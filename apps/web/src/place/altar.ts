import { altarDay, DOWN_THE_LINE_S, downTheLine, lampsAt, lineOfTheDay, type Occasion, occasionAt, type Offering, ONE_ALTAR, type Point, setLamp } from "@yogananda/core";
import type { Carrying, LetGo, Stay } from "../altar/carry.ts";
import { holdHandsTo } from "../altar/hands.ts";
import { keep, recall } from "../altar/keep.ts";
import { rename } from "../icons/names.ts";
import type { Spoken } from "../line/spoken.ts";
import { voice } from "../line/voice.ts";
import { showLamp } from "../phone/lamp.ts";
import { alwaysLit, find, isAnotherDay, less, smooth, today } from "./clock.ts";

const KINDLING_S = 1.7;
/** The flame that waits on the altar of five goes to Jesus's lamp first, and then down the line. */
const LIT_IN_ORDER = ["jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];
const [NEXT_LAMP_MS, CATCHES_MS] = [620, 1540];
const FIRST_CATCHES_MS = 700;
const BURN_OUT_MS = 6000;
const WAITING = "The lamps are waiting. Touch one to light them.";
const WORDS_STAY_MS = 9000;
const FLAME_LEAVES_MS = 500;
/** How much a lamp gains when the voice is at its strongest. */
const BRIGHTER = 0.45;
/** The light is offered three times around, and then the eye over the altar opens for a while. */
const ROUNDS = 3;
const [WAKES_S, AWAKE_S, SLEEPS_S] = [1.4, 7, 3.5];
/** When the light offers itself: how long it takes to reach the altar, and to go around once. */
const [TO_THE_ALTAR_S, ONE_ROUND_S] = [1.3, 2.3];
const PETALS_A_ROUND = 11;
const BURNS = "Lit for twelve hours. Only you can see it.";

export interface Told {
  at: string;
  title: string;
  text: string;
  sure: string;
  source: string;
}

/** What an altar asks of the picture of its place. */
export interface Shown {
  flare(): void;
  shed(at: Point, pace: Point): void;
  /** Where in the land a lamp let go at this point of the page would stand. */
  landing(x: number, y: number): Point | undefined;
  /** Draws again, for a visitor who asked for less motion. */
  refresh(): void;
}

const isTended = () => alwaysLit || recall("tended", "") === altarDay(new Date());

/** One of the places, as the page knows it: whose line it shows, which of its lamps are lit, and what is done there. */
export class Altar {
  readonly id: string;
  /** The lamp its flame is taken from. */
  readonly lamp: HTMLElement;
  readonly stories: Told[];
  line: Spoken;
  lighting = false;
  private tended = isTended();
  /** When the lamps were lit the last time, in milliseconds. */
  tendedAt = recall("tended-at", 0);
  private litAt: number | undefined;
  private readonly lampsLitAt = new Map<string, number>();
  private burnedOutAt: number | undefined;
  private quietens = 0;
  private flameGone = { away: false, since: -Infinity };
  private wokenAt = -Infinity;
  private offerings = recall<Offering[]>("lamps", []);

  constructor(
    readonly section: HTMLElement,
    private readonly lines: Spoken[],
    private readonly shown: Shown,
    private readonly carrying: Carrying,
  ) {
    this.id = section.id;
    this.lamp = section.querySelector<HTMLElement>("[data-thing=offering]") ?? find(section, "[data-lamp]");
    this.line = lines[0]!;
    this.stories = JSON.parse(section.querySelector("[data-stories]")?.textContent ?? "[]") as Told[];
    this.nameOffering();
  }

  get holdsAll(): boolean {
    return this.id === "altar";
  }

  /** Whether it is morning at the altar of five, and nobody has lit it yet. */
  get waits(): boolean {
    return this.holdsAll && !this.tended;
  }

  get isLit(): boolean {
    return this.litAt !== undefined;
  }

  kindle(): void {
    if (this.litAt !== undefined || this.waits) return;
    this.litAt = performance.now();
    if (this.holdsAll) LIT_IN_ORDER.forEach((id, i) => this.lampsLitAt.set(id, this.litAt! + (i + 1) * NEXT_LAMP_MS));
    this.section.dataset["lit"] = "";
  }

  /** The visitor has come to light the lamps this morning. */
  tend(): void {
    if (!this.waits || this.burnedOutAt !== undefined) return;
    this.tended = true;
    keep("tended", altarDay(new Date()));
    this.tendedAt = Date.now();
    keep("tended-at", this.tendedAt);
    showLamp();
    navigator.vibrate?.(12);
    this.nameOffering();
    this.say("");
  }

  private wickOf(lamp: HTMLElement): Point {
    const { left, width, bottom, height } = lamp.getBoundingClientRect();
    return [left + width / 2, bottom - height * 0.24];
  }

  /** Lights the lamp on the ledge, and carries its flame to the five, down the line of gurus to the last. */
  lightTheLamps(): void {
    this.tend();
    if (this.waits || this.litAt !== undefined) return;
    this.litAt = performance.now();
    this.section.dataset["lit"] = "";
    const catches = (id: string) => this.lampsLitAt.has(id) || this.lampsLitAt.set(id, performance.now());
    const finish = () => {
      LIT_IN_ORDER.forEach(catches);
      this.lighting = false;
      this.say("They burn until morning.");
      this.shown.refresh();
    };
    if (less.matches) return finish();
    this.lighting = true;
    const lamps = [this.lamp, ...LIT_IN_ORDER.map((id) => find(this.section, `[data-icon="${id}"] .lamp`))];
    const seconds = DOWN_THE_LINE_S * (lamps.length - 1);
    const passingOn = { isLit: () => false, take() {}, round() {}, tapped() {}, letGo: () => true };
    setTimeout(() => {
      this.carrying.perform(this.id, lamps[0]!, passingOn, seconds, (along) => {
        const { at, reached } = downTheLine(lamps.map((lamp) => this.wickOf(lamp)), along * seconds);
        LIT_IN_ORDER.slice(0, reached).forEach(catches);
        return { x: at[0], y: at[1] };
      });
      setTimeout(finish, seconds * 1000 + 200);
    }, FIRST_CATCHES_MS);
  }

  /** A new morning has come, or the lamps were lit on another page. */
  lookAtTheDay(isNewDay: boolean): void {
    this.offerings = recall("lamps", this.offerings);
    if (!this.holdsAll) return this.showToday();
    if (this.tended && isNewDay && !isTended()) {
      this.tended = false;
      this.burnOut();
    } else if (!this.tended && isTended()) {
      this.tended = true;
      this.tendedAt = recall("tended-at", 0);
      this.kindle();
      this.nameOffering();
      this.say("");
    }
    this.showToday();
  }

  private burnOut(): void {
    this.burnedOutAt = performance.now();
    setTimeout(() => {
      this.litAt = this.burnedOutAt = undefined;
      this.lampsLitAt.clear();
      delete this.section.dataset["lit"];
      this.nameOffering();
      if (this.waits) this.sayItWaits();
      else this.kindle();
      this.shown.refresh();
    }, less.matches ? 0 : BURN_OUT_MS);
  }

  /** While the lamps wait, the lamp the light is offered with lights them first. */
  private nameOffering(): void {
    if (this.holdsAll) rename(find(this.section, "[data-offer]"), this.waits ? "Light the lamps" : "Offer the light");
  }

  private left(now: number): number {
    return this.burnedOutAt === undefined ? 1 : 1 - smooth((now - this.burnedOutAt) / BURN_OUT_MS);
  }

  /** How far its own lamp burns, without the flame that is away in a hand. */
  get lit(): number {
    const now = performance.now();
    const caught = less.matches ? (this.waits ? 0 : 1) : this.litAt === undefined ? 0 : smooth((now - this.litAt) / 1000 / KINDLING_S);
    return caught * this.left(now) * this.flameHere * (this.holdsAll ? 1 : this.voiced);
  }

  /** How far each of the five has caught, in the order they stand. */
  get lamps(): number[] {
    if (!this.holdsAll) return [this.lit];
    if (less.matches) return ONE_ALTAR.map(() => (this.waits ? 0 : 1));
    const now = performance.now();
    return ONE_ALTAR.map((id) => smooth((now - (this.lampsLitAt.get(id) ?? Infinity)) / CATCHES_MS) * this.left(now));
  }

  /** The same, with the voice in the lamp of whoever's words are read. */
  get voicedLamps(): number[] {
    return this.holdsAll ? this.lamps.map((lit, i) => lit * (ONE_ALTAR[i] === this.line.master ? this.voiced : 1)) : [this.lit];
  }

  /** The lamp burns brighter with each word while its line is read aloud. */
  private get voiced(): number {
    return this.line.voice && voice.lately === this.line.voice ? 1 + BRIGHTER * voice.level : 1;
  }

  private get flameHere(): number {
    if (less.matches) return this.flameGone.away ? 0 : 1;
    const moved = Math.min(1, (performance.now() - this.flameGone.since) / FLAME_LEAVES_MS);
    return this.flameGone.away ? 1 - moved : moved;
  }

  sendFlame(away: boolean): void {
    this.flameGone = { away, since: performance.now() };
    this.shown.refresh();
  }

  showToday(): void {
    const date = today();
    this.line = lineOfTheDay(this.lines, date) as Spoken;
    for (const icon of this.section.querySelectorAll<HTMLElement>("[data-icon]")) icon.toggleAttribute("data-today", icon.dataset["icon"] === this.line.master);
  }

  /** What is kept at this altar today. */
  get occasion(): Occasion | undefined {
    const kept = occasionAt(this.id, today());
    /* The sky shows the moon as it is now, whatever day a page is about. */
    return kept?.id === "full-moon" && isAnotherDay() ? undefined : kept;
  }

  /** What there is to say about today, if anything is kept. */
  get keeps(): string | undefined {
    return isAnotherDay() ? undefined : this.occasion?.says;
  }

  sayItWaits(): void {
    this.say(this.keeps ? `${this.keeps} ${WAITING}` : WAITING, true);
  }

  get feast(): boolean {
    return this.occasion?.lamps ?? false;
  }

  get offered() {
    return lampsAt(this.offerings, this.id, Date.now());
  }

  /** Some words wear off after a while. Others stay until something else is said. */
  say(words: string, stays = false): void {
    const said = find(this.section, "[data-said]");
    clearTimeout(this.quietens);
    said.textContent = words;
    said.toggleAttribute("data-fresh", words !== "");
    if (words && !stays) this.quietens = window.setTimeout(() => said.removeAttribute("data-fresh"), WORDS_STAY_MS);
  }

  /** Whether these are the words it said last. */
  says(words: string): boolean {
    return find(this.section, "[data-said]").textContent === words;
  }

  /** Sets a lamp where the visitor let the flame go, or in a place of its own. */
  offer(where?: Point): void {
    this.offerings = setLamp(recall("lamps", this.offerings), this.id, Date.now(), where);
    keep("lamps", this.offerings);
    this.kindle();
    navigator.vibrate?.(12);
    this.shown.refresh();
  }

  private get pictures(): DOMRect[] {
    return [...this.section.querySelectorAll(".picture")].map((one) => one.getBoundingClientRect());
  }

  /** The smallest box around all its pictures. */
  private get around(): { left: number; right: number; top: number; bottom: number } {
    const boxes = this.pictures;
    return {
      left: Math.min(...boxes.map(({ left }) => left)),
      right: Math.max(...boxes.map(({ right }) => right)),
      top: Math.min(...boxes.map(({ top }) => top)),
      bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
    };
  }

  /** A friend's flame has come to lamps that burn already. */
  join(): void {
    this.honor(1);
    this.say("A friend’s flame burns here with yours.");
  }

  /** A circle closes before the altar: every flame leaps, and petals fall. After the third, the eye opens. */
  private honor(rounds: number): void {
    navigator.vibrate?.(8);
    if (this.holdsAll && rounds === ROUNDS) this.wokenAt = performance.now();
    if (less.matches) return;
    this.shown.flare();
    const { left, right, top } = this.around;
    for (let i = 0; i < PETALS_A_ROUND; i += 1) {
      this.shown.shed([(left + (right - left) * Math.random()) / innerHeight, top / innerHeight + (Math.random() - 0.7) * 0.2], [0, 0.1 * Math.random()]);
    }
  }

  /** How far the carved eye over the altar of five has opened, 0 to 1. */
  get awake(): number {
    if (less.matches) return 0;
    const since = (performance.now() - this.wokenAt) / 1000;
    return smooth(since / WAKES_S) * (1 - smooth((since - AWAKE_S) / SLEEPS_S));
  }

  /** Whether the flame may stay where it was let go. */
  private receive({ x, y, away: far, rounds, heldInPlace }: LetGo): boolean | Stay {
    if (this.holdsAll && rounds >= ROUNDS) return this.bless();
    const away = far > this.lamp.offsetHeight * 0.7;
    const where = this.holdsAll ? undefined : this.shown.landing(x, y);
    if (!heldInPlace && !rounds && (!away || (!where && !this.holdsAll))) {
      this.say("It’s back on its lamp. Carry it out a little farther, and let go.");
      return false;
    }
    this.offer(heldInPlace || !away ? undefined : where);
    this.say(BURNS);
    return true;
  }

  /** After the last round the flame comes to rest before them, for whoever is there to hold their hands to. */
  private bless(): Stay {
    const at = () => {
      const { left, right } = this.around;
      const lowest = Math.max(...[...this.section.querySelectorAll(".icon .lamp")].map((one) => one.getBoundingClientRect().bottom));
      return { x: (left + right) / 2, y: lowest, size: this.lamp.offsetHeight * 0.9 };
    };
    return holdHandsTo(at, (words) => this.say(words), () => {
      this.offer();
      this.say(BURNS);
    });
  }

  get watching(): Parameters<Carrying["from"]>[2] {
    return {
      isLit: () => (this.isLit || (less.matches && !this.waits)) && !this.lighting,
      take: () => {
        this.kindle();
        this.say(this.holdsAll ? "Circle the light before them, three times around, and let go." : "Think of someone. Carry the flame where you want it, and let go.");
      },
      round: (rounds) => this.honor(rounds),
      letGo: (at) => this.receive(at),
      tapped: () => this.say(this.holdsAll ? "Hold the flame, then circle it before them." : "Hold the flame, then carry it out."),
    };
  }

  /** The press of a button in place of a hand: it lights the lamps, offers the light, or sets a lamp. */
  press(): void {
    if (this.waits) return this.lightTheLamps();
    if (this.lighting) return;
    if (this.holdsAll) return this.offerTheLight();
    this.offer();
    this.say(`${BURNS} You can also carry the flame there yourself.`);
  }

  /** Offers the light by itself: up from its lamp, three times around before all five, and down onto the altar. */
  private offerTheLight(): void {
    if (less.matches) {
      this.offer();
      this.say(BURNS);
      return;
    }
    const box = this.around;
    const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    const reach = { x: (box.right - box.left) * 0.36, y: (box.bottom - box.top) * 0.36 };
    const [homeX, homeY] = this.wickOf(this.lamp);
    const seconds = TO_THE_ALTAR_S + ONE_ROUND_S * (ROUNDS + 0.06);
    this.carrying.perform(this.id, this.lamp, this.watching, seconds, (along) => {
      if (!("here" in this.section.dataset)) return undefined;
      const passed = along * seconds;
      const rising = smooth(passed / TO_THE_ALTAR_S);
      const turn = (Math.max(0, passed - TO_THE_ALTAR_S * 0.6) / ONE_ROUND_S) * 2 * Math.PI;
      const circle = { x: middle.x - reach.x * Math.sin(turn), y: middle.y + reach.y * Math.cos(turn) };
      return { x: homeX + (circle.x - homeX) * rising, y: homeY + (circle.y - homeY) * rising };
    });
  }
}
