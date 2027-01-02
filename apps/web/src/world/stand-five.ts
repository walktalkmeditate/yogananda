import { type Afloat, type DayFlowerName, dayNumber, emberAfter, type Occasion, OFFERED_AT_MOST, ONE_ALTAR, type Point, type Prasad, type PrasadName, type SkyYear } from "@yogananda/core";
import { Group, type Mesh, Vector3 } from "three";
import { air } from "./air.ts";
import { AltarOfFive, EYE, LAMPS_AT } from "./altar-stone.ts";
import { DayFlower } from "./day-flower.ts";
import { garlandOn, wornOn, wreathOn } from "./dress.ts";
import { Festive } from "./festive.ts";
import type { Burning } from "./fire.ts";
import { Flames, type Wick } from "./flames.ts";
import { Garland } from "./garland.ts";
import { Incense, TALL } from "./incense.ts";
import { across, middle, onWindow, type Pane, paneOf, pixelOf, tall, type Window } from "./layout.ts";
import { Leaving } from "./leaving.ts";
import { Alive } from "./life.ts";
import { LineBell } from "./line-bell.ts";
import { looseEmber, openStar, show, wokenEye } from "./lights-over.ts";
import { PETALS } from "./loose.ts";
import { carvedLotus } from "./lotus.ts";
import { OwnSky } from "./own-sky.ts";
import { Portrait } from "./portrait.ts";
import { Blessed } from "./prasad.ts";
import { wayUp } from "./rising.ts";
import type { Stand, Stepped } from "./stand.ts";
import { marbleReady } from "./stone.ts";
import { type Lying, Strewn } from "./strewn.ts";
import { Tanpura } from "./tanpura.ts";
import type { FlowerAt, FlowerNow, Telling } from "./telling.ts";
import { onTop, put } from "./thing-places.ts";
import { Book, Bowl, Chest, Conch, Letter, Mala, Mirror, OfferingLamp, type Thing } from "./things.ts";
import { untilOver } from "./ties.ts";
import { REACHES } from "./toran.ts";
import { VESSELS } from "./vessels.ts";
import { type Eye, seenAt, seenFrom } from "./window-camera.ts";

const NOTHING_YET: Prasad = { lies: {}, grown: 0, beads: 0, petals: 0 };
const LETTER_AT = 0.062;
const [CENTER, BABAJI] = [ONE_ALTAR.indexOf("jesus"), ONE_ALTAR.indexOf("babaji")];
/** How far the light of each lamp on the altar carries. */
const [LAMP_REACH, OFFERING_REACH] = [0.5, 0.95];
const LAMP_POWER = 0.62;
/** Where flowers lie beside each lamp: how far across from it, in widths of its picture, and how far before the pictures. */
const LAID: [x: number, z: number][] = [[-0.33, 0.1], [-0.24, 0.128], [-0.42, 0.125], [0.27, 0.12], [0.36, 0.098], [-0.15, 0.108]];
/** On a day that is kept, how far before the others small lamps stand, how large, and how many for each of a picture's widths between two. */
const ROW = { before: 0.058, size: 0.4, many: 1.7 };
/** The toran hangs this far before the great arch, and this far to each side of the carved eye, in widths of the middle picture. */
const [TORAN_AT, EYE_FREE] = [0.035, 0.27];
/** How far before the pictures the flower lies once it was laid before one, and how far a hand holds it. */
const [LAID_AT, IN_HAND] = [LAMPS_AT + 0.05, 0.42];
/** How much light is gone from a picture while the light is offered, and from one whose lamp isn't lit. */
const [IN_ARATI, UNLIT] = [0.86, 0.4];
/** At the innermost of a chant, how much light is gone from a picture, and how much of what the lamps throw on the stone. */
const [PICTURE_WITHIN, STONE_WITHIN] = [0.26, 0.8];

/** How far before the altar the ember of the incense rises, how large it is, and how often it throws a spark, in seconds. */
const EMBER_RISES = { before: 0.07, size: 0.15, sparks: 0.17 };
/** The star in the carved eye glimmers for somebody who has sat here. Under it is the way to their sky. */
const GLIMMERS = 0.2;
/** The bell stands on the step this far before the pictures, at the right of the place that the page keeps for it, and hangs at the left: this far from either side, and this tall, in widths of the middle picture. It hangs by its ring this high up in that place. */
const BELL = { before: LAMPS_AT + 0.02, within: 0.2, tall: 0.27, hangs: 0.8 };
/** How near to a picture, to the star and to the great arch nothing can be seen behind them, in widths of the middle picture, and how high a picture's frame stands over it. */
const HIDES = { beside: 0.13, over: 0.3, star: 0.2, arch: 0.07 };
/** The small lamp beside the incense: how far its light carries, how strong it is, and how soon it catches, in seconds. */
const BESIDE = { reach: 0.3, power: 0.3, catches: 0.9 };
/** How far somebody's own stars reach around it, in window heights. */
const OWN_SKY = 0.62;

/** All five on one altar, and what lies before them. */
export class StandOfFive implements Stand {
  readonly group = new Group();
  readonly hosts = true;
  readonly petal: string;
  private readonly stone: AltarOfFive;
  private readonly festive: Festive | undefined;
  /** Which of the pictures have a wreath today. */
  private readonly wreathed: number[];
  private readonly things: Record<string, Thing>;
  private readonly letter = new Letter();
  private readonly flower = new DayFlower();
  readonly todays = new Group().add(this.letter.group, this.flower.group);
  private readonly leaving = new Leaving();
  private readonly offering = new OfferingLamp();
  readonly incense = new Incense();
  private readonly bell = new LineBell();
  private readonly alive = new Alive();
  private readonly flames = new Flames();
  private readonly offerings = new Flames(40);
  private readonly beside = new Flames(60);
  private besideBurns = 0;
  private readonly woken = wokenEye();
  private readonly star = openStar();
  private readonly ember = looseEmber();
  private sparkIn = 0;
  private ownSky: OwnSky | undefined;
  private skyOf: SkyYear | undefined;
  private pictures: Pane[] = [];
  private readonly cups = Array.from({ length: OFFERED_AT_MOST }, () => VESSELS.cup().group);
  private readonly portraits: Portrait[];
  private readonly garlands: Garland[];
  private readonly strewn: Strewn[];
  shed?: (at: Point, pace: Point) => void;
  spit?: (at: Point) => void;
  private wicks: Omit<Wick, "lit">[] = [];
  private between: number[] = [];
  private window: Window = { wide: 1, high: 1 };
  private eye: Eye = { x: 0, y: 0, far: 1.5 };
  private wide = 1;
  private floor = 0;
  /** What has come back from sitting here. */
  private readonly blessed: Blessed;
  private readonly lotus: Mesh;
  private readonly place = new Vector3();

  constructor(
    private readonly section: HTMLElement,
    occasion?: Occasion,
    prasad: Prasad = NOTHING_YET,
  ) {
    const worn = occasion && wornOn(occasion);
    this.petal = PETALS[worn?.falls ?? "marigold"]!;
    this.flames.spat = (at) => this.spit?.(at);
    this.stone = new AltarOfFive(ONE_ALTAR.length, worn?.cloth ?? "altar");
    const book = new Book();
    const stopped = section.querySelector<HTMLElement>("[data-thing=book][data-stopped]")?.dataset["stopped"];
    if (stopped !== undefined) book.mark(stopped as DayFlowerName | "");
    this.things = { bowl: new Bowl(), book, conch: new Conch(), mala: new Mala(prasad.beads), chest: new Chest(), mirror: new Mirror(), tanpura: new Tanpura() };
    this.group.add(this.stone.group, this.todays, this.leaving.group, this.offering.group, this.incense.group, this.bell.group, this.woken, this.star, this.ember, ...Object.values(this.things).map(({ group }) => group), ...this.cups);
    this.blessed = new Blessed(prasad, this.incense.group);
    this.lotus = carvedLotus(prasad.petals);
    this.group.add(this.blessed.group, this.lotus);
    const icons = [...section.querySelectorAll<HTMLElement>("[data-icon]")];
    this.portraits = icons.map((icon) => new Portrait(icon.querySelector<HTMLImageElement>(".picture img")!));
    const today = dayNumber(new Date());
    const wreaths = icons.map((icon) => wreathOn(icon.dataset["icon"]!, icon.dataset["flower"]!, occasion));
    this.wreathed = wreaths.flatMap((flower, i) => (flower ? [i] : []));
    this.festive = worn && new Festive(worn, wreaths.flatMap((flower) => flower ?? []), today);
    if (this.festive) this.group.add(this.festive.group);
    const flowers = icons.map((icon) => garlandOn(icon.dataset["icon"]!, icon.dataset["flower"]!, occasion));
    this.garlands = icons.map((_, i) => new Garland(flowers[i]!, dayNumber(new Date()) * 31 + i, (at, pace) => this.shed?.(at, pace)));
    this.group.add(...this.portraits.map(({ mesh }) => mesh), ...this.garlands.map(({ group }) => group));
    this.strewn = icons.map((_, i) => new Strewn(flowers[i]!, dayNumber(new Date()) + i * 7, LAID.length));
    this.group.add(...this.strewn.map(({ mesh }) => mesh));
    this.woken.renderOrder = 6;
    this.star.renderOrder = -3;
    this.ember.renderOrder = 9;
    this.ember.scale.setScalar(EMBER_RISES.size);
  }

  async ready(): Promise<void> {
    await Promise.all([marbleReady(), this.stone.cloth.ready(), ...this.portraits.map((one) => one.ready())]);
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
    /* The flower may lie before one of the five, far above the ledge. */
    const highestFoot = Math.max(...panes(".things > .thing:not(.flower)").map(({ bottom }) => bottom));
    this.stone.setOut({ pictures, lamps, front, highestFoot, wide: this.wide }, eye);
    const { ledgeTop } = this.stone;
    pictures.forEach((pane, i) => {
      this.portraits[i]!.stand(pane);
      this.garlands[i]!.hang(pane, this.wide);
    });

    this.wicks = lamps.map((pane): Omit<Wick, "lit"> => {
      const at = seenAt({ x: middle(pane), y: pane.bottom + tall(pane) * 0.24 }, LAMPS_AT, eye);
      return { ...at, z: LAMPS_AT, size: tall(pane) * 0.72, reach: LAMP_REACH, power: LAMP_POWER };
    });
    lamps.forEach((lamp, i) => {
      const [unit, bed] = [across(pictures[i]!), seenAt({ x: middle(lamp), y: lamp.bottom }, LAMPS_AT, eye)];
      this.strewn[i]!.lay(LAID.map(([x, z]): Lying => ({ x: bed.x + x * unit, y: bed.y, z, size: unit * 0.078 })));
    });
    this.festive?.setOut({
      wreathed: this.wreathed.map((i) => pictures[i]!),
      lines: [-1, 1].map((side) => this.fromTheEye(side, pictures)),
      at: TORAN_AT,
      lamps: this.rowsOfLamps(lamps, across(pictures[CENTER]!)),
      wide: this.wide,
    });
    for (const [name, thing] of Object.entries(this.things)) {
      const pane = this.pane(this.section.querySelector(`[data-thing="${name}"]`));
      thing.group.visible = pane !== undefined;
      if (pane) put(thing, onTop(pane, ledgeTop, eye), eye);
    }
    const offering = this.pane(this.section.querySelector("[data-thing=offering]"));
    if (offering) {
      const at = onTop(offering, ledgeTop, eye);
      put(this.offering, at, eye);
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
    const bell = this.pane(this.section.querySelector("[data-thing=bell]"));
    this.bell.group.visible = bell !== undefined;
    if (bell) {
      const unit = across(pictures[CENTER]!);
      const within = Math.min(across(bell) / 2, BELL.within * unit);
      const foot = { ...seenAt({ x: bell.right - within, y: bell.bottom }, BELL.before, eye), z: BELL.before };
      const hook = this.stone.hookOver(bell.left + within, foot.y);
      const { x, y: top } = seenAt({ x: bell.left + within, y: bell.bottom + tall(bell) * BELL.hangs }, hook.z, eye);
      this.bell.setOut(foot, { ...hook, x }, top, unit * BELL.tall);
    }
    const lowest = Math.min(...lamps.map(({ bottom }) => bottom));
    this.between = lamps.filter(({ bottom }) => bottom - lowest < 0.002).map(middle).sort((a, b) => a - b);
    this.floor = 0.5 - front.top;

    this.pictures = pictures;
    const center = pictures[CENTER]!;
    const unit = across(center);
    this.woken.position.set(0, center.top + unit * 0.42, 0.02);
    this.woken.scale.setScalar(unit * 0.155);
    this.star.position.set(0, center.top + unit * 0.42, -0.06);
    this.star.scale.setScalar(Math.max(...pictures.map(({ right }) => right)) * 0.8);
    this.lotus.position.set(0, center.top + unit * 0.42, 0.003);
    this.lotus.scale.setScalar(unit * EYE);
    this.blessed.setOut(pictures, lamps, LAMPS_AT, eye);
  }

  isFree(x: number, y: number): boolean {
    const center = this.pictures[CENTER];
    if (!center) return false;
    const unit = across(center);
    const isOnStar = Math.hypot(x, y - center.top - unit * 0.42) < unit * HIDES.star;
    const isOnArch = this.stone.overhead.some(([ax, ay]) => Math.hypot(x - ax, y - ay) < unit * HIDES.arch);
    return !isOnStar && !isOnArch && !this.pictures.some(({ left, right, top, bottom }) => x > left - unit * HIDES.beside && x < right + unit * HIDES.beside && y < top + unit * HIDES.over && y > bottom - unit);
  }

  /** The small lamp beside the incense. */
  private burnBeside(isLit: boolean, passed: number): Burning[] {
    const to = Number(isLit);
    this.besideBurns = passed ? this.besideBurns + Math.max(-passed / BESIDE.catches, Math.min(passed / BESIDE.catches, to - this.besideBurns)) : to;
    if (!this.besideBurns) return [];
    const { at, size } = this.incense.lamp();
    const wick: Wick = { x: at.x, y: at.y, z: at.z, size, lit: this.besideBurns };
    return this.beside.burn([wick], [seenFrom(at, this.eye)], this.wide, passed).map((one) => ({ ...one, reach: BESIDE.reach, power: BESIDE.power, wick: true }));
  }

  /** Lays the flower where it lies, or holds it before everything else while a hand carries it. */
  private lay({ name, seed, open, gone, light, holds, isLaid, lies, now, lifted }: FlowerNow): void {
    const { eye, window } = this;
    const pane = ({ x, y, wide }: FlowerAt): Pane => paneOf({ left: x - wide / 2, right: x + wide / 2, top: y - wide / 2, bottom: y }, window);
    const [there, here] = [pane(lies), pane(now)];
    const rests = isLaid ? LAID_AT : onTop(there, this.stone.ledgeTop, eye).z;
    const z = rests + (IN_HAND - rests) * lifted;
    const { x, y } = seenAt({ x: middle(here), y: here.bottom }, z, eye);
    put(this.flower, { x, y, z, scale: (across(here) * (eye.far - z)) / eye.far }, eye);
    this.flower.open = open;
    this.flower.lit = light;
    if (!this.flower.become(name, seed, gone)) return;
    this.shed?.([(now.x + now.wide * 0.2) / window.high, (now.y - now.wide * 0.4) / window.high], [0, 0.03]);
    if (holds) this.leaving.go(wayUp(seenFrom(this.heart, eye), seenFrom(this.woken.position, eye), this.pictures, this.wide));
  }

  get heart(): { x: number; y: number; z: number; wide: number } {
    const { x, y, z } = this.flower.light.getWorldPosition(this.place);
    return { x, y, z, wide: this.flower.group.scale.x };
  }

  /** Where what has come back from sitting lies, in the page's pixels. */
  prasad(): Map<PrasadName, { x: number; y: number }> {
    return new Map(this.blessed.seen(this.eye).map(([name, at]) => [name, pixelOf(at, this.window)]));
  }

  /** The great arch on one side, from beside the carved eye, which stays free, outward. */
  private fromTheEye(side: number, pictures: Pane[]): Point[] {
    const line = this.stone.overhead.filter(([x]) => x * side > across(pictures[CENTER]!) * EYE_FREE).sort(([a], [b]) => (a - b) * side);
    return untilOver(line.map(([x, y]): Point => {
      const at = seenFrom({ x, y, z: 0 }, this.eye);
      return [at.x, at.y];
    }), pictures, REACHES);
  }

  /** On each step, small lamps between the large ones. */
  private rowsOfLamps(lamps: Pane[], unit: number): Lying[] {
    return lamps.flatMap((lamp) => {
      const next = lamps.filter((one) => Math.abs(one.bottom - lamp.bottom) < 0.002 && middle(one) > middle(lamp)).sort((a, b) => middle(a) - middle(b))[0];
      if (!next) return [];
      const many = Math.max(1, Math.round(((middle(next) - middle(lamp)) / unit) * ROW.many));
      const size = tall(lamp) * 0.72 * ROW.size;
      const { y } = seenAt({ x: 0, y: lamp.bottom }, LAMPS_AT, this.eye);
      return Array.from({ length: many }, (_, i): Lying => ({ x: middle(lamp) + ((middle(next) - middle(lamp)) * (i + 1)) / (many + 1), y: y + size * 0.33, z: LAMPS_AT + ROW.before, size }));
    });
  }

  /** At night somebody's own stars go round the star over the altar. */
  private standUnder(sky: SkyYear | undefined): void {
    if (sky !== this.skyOf) {
      this.ownSky?.mesh.removeFromParent();
      this.ownSky?.discard();
      this.ownSky = sky && new OwnSky(sky);
      this.skyOf = sky;
      if (this.ownSky) this.group.add(this.ownSky.mesh);
    }
    if (!this.ownSky) return;
    this.ownSky.mesh.position.copy(this.star.position);
    this.ownSky.mesh.scale.setScalar(OWN_SKY);
    this.ownSky.step();
  }

  /** The ember goes up to the star, and sheds sparks. */
  private rise(along: number | undefined, passed: number): void {
    show(this.ember, along === undefined ? 0 : Math.min(1, along * 12, (1 - along) * 9));
    if (along === undefined) return;
    const { eye } = this;
    const to = seenFrom(this.woken.position, eye);
    const eased = along * along * (3 - 2 * along);
    const { x, y } = wayUp(seenFrom(this.incense.tip(), eye), to, this.pictures, this.wide)(0.35 * along + 0.65 * eased);
    const at = seenAt({ x, y }, EMBER_RISES.before, eye);
    this.ember.position.set(at.x, at.y, EMBER_RISES.before);
    this.sparkIn -= passed;
    if (this.sparkIn > 0) return;
    this.sparkIn = EMBER_RISES.sparks;
    this.spit?.([x + this.wide / 2, 0.5 - y]);
  }

  /** Lamps this visitor has set stand on the step between the others. */
  private offered(lamps: Afloat[], passed: number): Burning[] {
    this.cups.forEach((cup, i) => (cup.visible = i < lamps.length));
    const gaps = Math.max(1, this.between.length - 1);
    const inEach = Math.ceil(OFFERED_AT_MOST / gaps);
    const wicks = lamps.map(({ slot, age }, i): Wick => {
      const gap = (slot + Math.floor(gaps / 2)) % gaps;
      const [left = 0, right = 0] = this.between.slice(gap, gap + 2);
      const size = (this.wicks[0]?.size ?? 0.1) * 0.42;
      const x = left + ((right - left) * (Math.floor(slot / gaps) + 1)) / (inEach + 1);
      const at = { x, y: this.stone.lampFloor + size * 0.33, z: LAMPS_AT + 0.03 };
      const cup = this.cups[i]!;
      cup.position.set(at.x, at.y, at.z);
      cup.scale.setScalar(size);
      return { ...at, size, lit: Math.min(1, age / 1.6), own: slot };
    });
    return this.offerings.burn(wicks, wicks.map((wick) => seenFrom(wick, this.eye)), this.wide, passed);
  }

  step(telling: Telling, passed: number): Stepped {
    const { eye } = this;
    this.stone.shrines.forEach((shrine, i) => (shrine.shine = (telling.lit[i] ?? 0) * Math.max(i === telling.speaks ? 1 : 0.42, telling.awake, telling.open)));
    const living = (name: string, { group }: Thing) => {
      const { x, y } = seenFrom(group.getWorldPosition(this.place), eye);
      return this.alive.at(name, x + this.wide / 2, 0.5 - y, passed);
    };
    for (const [name, thing] of Object.entries(this.things)) thing.be(telling.mood(name), living(name, thing));
    this.letter.be(telling.mood("letter"), living("letter", this.letter));
    this.offering.be(telling.mood("offering"));
    this.flower.group.visible = telling.flower !== undefined;
    if (telling.flower) {
      this.lay(telling.flower);
      this.flower.be({ ...telling.mood("flower"), near: telling.flower.lifted }, living("flower", this.flower));
    }
    this.leaving.step(eye, passed);
    this.incense.be(telling.mood("incense"));
    if (telling.bell) {
      const { x, y } = seenFrom(this.bell.middle, eye);
      this.bell.step(telling.bell, telling.mood("bell"), this.alive.at("bell", x + this.wide / 2, 0.5 - y, passed).gust, passed);
    }
    const { along, star } = emberAfter(telling.outFor ?? -1);
    show(this.woken, Math.max(telling.awake, star * (1 - 0.42 * telling.risen), telling.sky ? GLIMMERS * (1 + 0.35 * Math.sin(air.uTime.value * 0.7)) : 0));
    this.rise(along, passed);
    this.standUnder(telling.sky);
    show(this.star, telling.open);

    const hand = telling.held && { ...onWindow(telling.held, this.window), near: 1 };
    this.portraits.forEach((portrait, i) => portrait.be({ dim: Math.max(IN_ARATI * telling.arati, PICTURE_WITHIN * telling.inward, UNLIT * (1 - Math.min(1, telling.lit[i] ?? 0)) * (1 - 0.6 * air.uDay.value)), hand }));
    this.garlands.forEach((garland) => garland.step(eye, this.wide, passed));
    this.stone.cloth.step(passed);

    const wicks = this.wicks.map((wick, i): Wick => ({ ...wick, power: (wick.power ?? 1) * (1 - STONE_WITHIN * telling.inward), lit: i < ONE_ALTAR.length ? (telling.lit[i] ?? 0) : telling.offering }));
    const burning = this.flames.burn(wicks, wicks.map((wick) => seenFrom(wick, eye)), this.wide, passed);
    this.blessed.step(telling.mood, living, burning[BABAJI]?.lean ?? 0);
    const { incense } = telling;
    let tip: Stepped["tip"];
    this.incense.group.visible = incense !== undefined;
    if (incense) {
      const tall = incense.whole / TALL;
      const pane = paneOf({ left: incense.x - tall / 2, right: incense.x + tall / 2, top: incense.y - tall, bottom: incense.y }, this.window);
      const at = onTop(pane, this.stone.ledgeTop, eye);
      put(this.incense, at, eye);
      this.incense.stand(incense, air.uTime.value);
      if (incense.burns) {
        const burns = this.incense.tip();
        const seen = seenFrom(burns, eye);
        tip = { at: [seen.x + this.wide / 2, 0.5 - seen.y], z: burns.z };
      }
    }
    const beside = incense ? this.burnBeside(telling.together ?? false, passed) : [];
    const small = this.festive?.step(eye, this.wide, telling.lit[CENTER] ?? 0, passed, 1 - air.uCalm.value, this.shed) ?? [];
    return { burning: [...burning, ...beside, ...small, ...this.offered(telling.offered, passed)], tip, floor: this.floor };
  }

  flame(i: number) {
    return this.flames.flame(i);
  }

  flare(): void {
    this.flames.flare();
  }

  discard(): void {
    for (const portrait of this.portraits) portrait.discard();
    this.ownSky?.discard();
  }
}
