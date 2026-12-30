import { type Afloat, OFFERED_AT_MOST, ONE_ALTAR } from "@yogananda/core";
import { Group } from "three";
import { AltarOfFive, LAMPS_AT } from "./altar-stone.ts";
import type { Burning } from "./fire.ts";
import { Flames, type Wick } from "./flames.ts";
import { across, middle, type Pane, paneOf, tall, type Window } from "./layout.ts";
import { openStar, show, wokenEye } from "./lights-over.ts";
import { PETALS } from "./loose.ts";
import type { Stand, Stepped } from "./stand.ts";
import type { Telling } from "./telling.ts";
import { onTop, put } from "./thing-places.ts";
import { Book, Bowl, Chest, Conch, Letter, Mala, Mirror, OfferingLamp, Stick, type Thing } from "./things.ts";
import { VESSELS } from "./vessels.ts";
import { type Eye, seenAt, seenFrom } from "./window-camera.ts";

const LETTER_AT = 0.062;
const CENTER = ONE_ALTAR.indexOf("jesus");
/** How far the light of each lamp on the altar carries. */
const [LAMP_REACH, OFFERING_REACH] = [0.5, 0.95];

/** All five on one altar, and what lies before them. */
export class StandOfFive implements Stand {
  readonly group = new Group();
  readonly hosts = true;
  readonly petal = PETALS["marigold"]!;
  private readonly stone = new AltarOfFive(ONE_ALTAR.length);
  private readonly things: Record<string, Thing>;
  private readonly letter = new Letter();
  private readonly offering = new OfferingLamp();
  private readonly stick = new Stick();
  private readonly flames = new Flames(ONE_ALTAR.length + 1);
  private readonly woken = wokenEye();
  private readonly star = openStar();
  private readonly cups = Array.from({ length: OFFERED_AT_MOST }, () => VESSELS.cup().group);
  private wicks: Omit<Wick, "lit">[] = [];
  private between: number[] = [];
  private window: Window = { wide: 1, high: 1 };
  private eye: Eye = { x: 0, y: 0, far: 1.5 };
  private wide = 1;
  private floor = 0;

  constructor(private readonly section: HTMLElement) {
    const book = new Book();
    book.hasRibbon = section.querySelector("[data-thing=book][data-stopped]") !== null;
    this.things = { bowl: new Bowl(), book, conch: new Conch(), mala: new Mala(), chest: new Chest(), mirror: new Mirror() };
    this.group.add(this.stone.group, this.letter.group, this.offering.group, this.stick.group, this.woken, this.star, ...Object.values(this.things).map(({ group }) => group), ...this.cups);
    this.woken.renderOrder = 6;
    this.star.renderOrder = -3;
  }

  private pane(part: Element | null): Pane | undefined {
    const box = part?.getBoundingClientRect();
    return box?.width ? paneOf(box, this.window) : undefined;
  }

  setOut(window: Window, eye: Eye): void {
    this.window = window;
    this.eye = eye;
    this.wide = window.wide / window.high;
    const panes = (what: string) => [...this.section.querySelectorAll(what)].flatMap((part) => this.pane(part) ?? []);
    const [pictures, lamps] = [panes(".icon .picture"), panes(".icon .lamp")];
    const front = this.pane(this.section.querySelector(".front"));
    if (!front || pictures.length < ONE_ALTAR.length) return;
    const highestFoot = Math.max(...panes(".things > .thing").map(({ bottom }) => bottom));
    this.stone.setOut({ pictures, lamps, front, highestFoot, wide: this.wide }, eye);
    const { ledgeTop } = this.stone;

    this.wicks = lamps.map((pane): Omit<Wick, "lit"> => {
      const at = seenAt({ x: middle(pane), y: pane.bottom + tall(pane) * 0.24 }, LAMPS_AT, eye);
      return { ...at, z: LAMPS_AT, size: tall(pane) * 0.72, reach: LAMP_REACH, power: 1 };
    });
    for (const [name, thing] of Object.entries(this.things)) {
      const pane = this.pane(this.section.querySelector(`[data-thing="${name}"]`));
      thing.group.visible = pane !== undefined;
      if (pane) put(thing, onTop(pane, ledgeTop, eye));
    }
    const offering = this.pane(this.section.querySelector("[data-thing=offering]"));
    if (offering) {
      const at = onTop(offering, ledgeTop, eye);
      put(this.offering, at);
      this.wicks.push({ x: at.x, y: at.y + at.scale * OfferingLamp.WICK, z: at.z, size: at.scale * 0.62, reach: OFFERING_REACH, power: 1.3 });
    }
    const letter = this.pane(this.section.querySelector("[data-thing=letter]"));
    this.letter.group.visible = letter !== undefined;
    if (letter) {
      const icon = this.section.querySelector("[data-icon]:has([data-thing=letter])");
      const lamp = this.pane(icon?.querySelector(".lamp") ?? null);
      const at = seenAt({ x: middle(letter), y: (lamp ?? letter).bottom }, LETTER_AT, eye);
      this.letter.group.position.set(at.x, at.y, LETTER_AT);
      this.letter.group.scale.setScalar(across(letter));
    }
    const lowest = Math.min(...lamps.map(({ bottom }) => bottom));
    this.between = lamps.filter(({ bottom }) => bottom - lowest < 0.002).map(middle).sort((a, b) => a - b);
    this.floor = 0.5 - front.top;

    const center = pictures[CENTER]!;
    const unit = across(center);
    this.woken.position.set(0, center.top + unit * 0.42, 0.02);
    this.woken.scale.setScalar(unit * 0.155);
    this.star.position.set(0, center.top + unit * 0.42, -0.06);
    this.star.scale.setScalar(Math.max(...pictures.map(({ right }) => right)) * 0.8);
  }

  /** Lamps this visitor has set stand on the step between the others. */
  private offered(lamps: Afloat[]): Burning[] {
    this.cups.forEach((cup, i) => (cup.visible = i < lamps.length));
    const gaps = Math.max(1, this.between.length - 1);
    const inEach = Math.ceil(OFFERED_AT_MOST / gaps);
    return lamps.map(({ slot, age }, i): Burning => {
      const gap = (slot + Math.floor(gaps / 2)) % gaps;
      const [left = 0, right = 0] = this.between.slice(gap, gap + 2);
      const size = (this.wicks[0]?.size ?? 0.1) * 0.42;
      const x = left + ((right - left) * (Math.floor(slot / gaps) + 1)) / (inEach + 1);
      const at = { x, y: this.stone.lampFloor + size * 0.33, z: LAMPS_AT + 0.03 };
      const cup = this.cups[i]!;
      cup.position.set(at.x, at.y, at.z);
      cup.scale.setScalar(size);
      return { ...at, size, lean: 0, height: 1, lit: Math.min(1, age / 1.6), seed: slot * 5 + 2 };
    });
  }

  step(telling: Telling, passed: number): Stepped {
    const { eye } = this;
    this.stone.shrines.forEach((shrine, i) => (shrine.shine = (telling.lit[i] ?? 0) * Math.max(i === telling.speaks ? 1 : 0.42, telling.awake, telling.open)));
    for (const [name, thing] of Object.entries(this.things)) thing.be(telling.mood(name));
    this.letter.be(telling.mood("letter"));
    this.offering.be(telling.mood("offering"));
    this.stick.be(telling.mood("incense"));
    show(this.woken, telling.awake);
    show(this.star, telling.open);

    const wicks = this.wicks.map((wick, i): Wick => ({ ...wick, lit: i < ONE_ALTAR.length ? (telling.lit[i] ?? 0) : telling.offering }));
    const burning = this.flames.burn(wicks, wicks.map((wick) => seenFrom(wick, eye)), this.wide, passed);
    const { incense } = telling;
    let tip: Stepped["tip"];
    this.stick.group.visible = incense !== undefined;
    if (incense) {
      const pane = paneOf({ left: incense.x - incense.whole / 2, right: incense.x + incense.whole / 2, top: incense.y - incense.whole, bottom: incense.y }, this.window);
      const at = onTop(pane, this.stone.ledgeTop, eye);
      put(this.stick, at);
      this.stick.stand(incense.height, incense.leans);
      if (incense.burns) {
        const up = (incense.whole * (incense.height + 0.06)) / this.window.high;
        tip = [incense.x / this.window.high + up * incense.leans, incense.y / this.window.high - up];
      }
      this.stick.burns = incense.burns;
    }
    return { burning: [...burning, ...this.offered(telling.offered)], tip, floor: this.floor };
  }

  flame(i: number) {
    return this.flames.all[i] ?? this.flames.all[CENTER]!;
  }

  flare(): void {
    this.flames.flare();
  }
}
