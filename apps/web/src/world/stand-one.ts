import { dayNumber, Hanging, type Occasion, PLACES, type Point } from "@yogananda/core";
import { Group, Mesh, Vector3 } from "three";
import { seeded } from "../scenes/drawing.ts";
import { room } from "../scenes/room.ts";
import { Cloth } from "./cloth.ts";
import { DayFlower } from "./day-flower.ts";
import { carvedStone, marble, marbleReady, slab, underCloth } from "./stone.ts";
import { FRAME, Shrine } from "./altar-stone.ts";
import { air } from "./air.ts";
import { garlandOn, wornOn, wreathOn } from "./dress.ts";
import { Festive } from "./festive.ts";
import type { Burning } from "./fire.ts";
import { Flames, type Wick } from "./flames.ts";
import { across, middle, onWindow, type Pane, paneOf, tall, type Window } from "./layout.ts";
import { Garland } from "./garland.ts";
import { KEEPS } from "./keepsakes.ts";
import { Alive, type Life } from "./life.ts";
import { LineBell } from "./line-bell.ts";
import { formingEye, show } from "./lights-over.ts";
import { PETALS } from "./loose.ts";
import { archFace, Portrait } from "./portrait.ts";
import type { Stand, Stepped, Tip } from "./stand.ts";
import { stuff } from "./stuff.ts";
import type { Loosened } from "./taken.ts";
import type { Bloom, Telling } from "./telling.ts";
import { onTop, type Placed, put } from "./thing-places.ts";
import { Letter, Stick, type Thing } from "./things.ts";
import { type Lying, Strewn } from "./strewn.ts";
import { type Vessel, VESSELS } from "./vessels.ts";
import { WhiteFlower } from "./white-flower.ts";
import { type Eye, seenAt, seenFrom } from "./window-camera.ts";

/** Where the front edge of the ledge is, and how far back it goes. */
const [LEDGE, DEEP] = [0.24, 0.37];
const REACH = 0.85;
/** How large the flame of the small lamp beside a master's keepsake is, in window heights. */
const VOTIVE = 0.034;
/** How many loose flowers lie before a picture. */
const STREWN = 34;
/** On a day that is kept, small lamps stand along the back of the table, this far apart. */
const ROW = { apart: 0.13, z: LEDGE - DEEP + 0.03, size: 0.03 };
/** Where the flower that was brought to him lies: how far back, how wide it is at most, in window heights, how much of its room it fills, and how far its head is from its middle. */
const GIVEN = { z: LEDGE - DEEP + 0.06, wide: 0.22, fills: 1.25, head: 0.14 };
/** Where the white flower comes up: in whose mountains, just behind the table, how far across the window, and how large it is. */
const WHITE = { at: "babaji", z: LEDGE - DEEP - 0.1, under: 0.05, across: 0.37, size: 0.22, share: 0.36 };
/** How much of a whole stick of incense stands beside a master's lamp. */
const STICK = 0.8;
const LEANS = 0.1;
/** The bell hangs from somewhere over the window. It is this tall and hangs this high, in heights of the place the page keeps for it. */
const BELL = { from: 0.62, tall: 0.15, hangs: 0.8 };

export interface OneAltar {
  vessel: keyof typeof VESSELS;
  flower: string;
  /** The last altar holds dark glass where the others hold a picture. */
  glass?: boolean;
}

/** The dark glass of the last altar. It shows the flame before it, and nothing else. */
const darkGlass = () => stuff({ surface: "albedo = vec3(0.0025, 0.003, 0.004); gloss = 0.5; open = 0.12;" });

/** One picture on a ledge of stone, with a lamp of its own beside it. */
export class StandOfOne implements Stand {
  readonly group = new Group();
  readonly hosts = false;
  readonly petal: string;
  private readonly shrine: Shrine;
  private readonly cloth: Cloth;
  private readonly ledge = new Mesh(slab(), underCloth());
  private readonly plinth = new Mesh(slab(), marble({ plants: true }));
  private readonly vessel: Vessel;
  private readonly hanging: Hanging | undefined;
  private readonly letter = new Letter();
  private readonly keepsake: Thing | undefined;
  /** A small clay lamp that stands beside it. */
  private readonly votive = VESSELS.cup().group;
  private votiveAt: Lying | undefined;
  private readonly strewn: Strewn | undefined;
  private readonly festive: Festive | undefined;
  /** The flower of the day, if it was brought to him. */
  private readonly given = new DayFlower(false);
  private loosens: Loosened | undefined;
  private readonly white: WhiteFlower | undefined;
  readonly todays = new Group().add(this.given.group);
  /** Lays the loose flowers again, around it or where it was. */
  private strewAgain: () => void = () => undefined;
  private readonly bell = new LineBell();
  private readonly alive = new Alive();
  private readonly stick = new Stick();
  private readonly flames: Flames;
  private readonly forming = formingEye();
  private wick: Omit<Wick, "lit"> | undefined;
  private tip: Tip | undefined;
  /** Where the incense stands, and how tall a whole stick of it is. */
  private stands: { foot: Placed; high: number } | undefined;
  private readonly portrait: Portrait | undefined;
  private readonly garland: Garland | undefined;
  shed?: (at: Point, pace: Point) => void;
  spit?: (at: Point) => void;
  private readonly spot = new Vector3();
  private wide = 1;
  private floor = 0;
  private window: Window = { wide: 1, high: 1 };
  private picture: Pane | undefined;
  private eye: Eye = { x: 0, y: 0, far: 1.5 };

  constructor(
    private readonly section: HTMLElement,
    { vessel, flower: daily, glass }: OneAltar,
    occasion?: Occasion,
  ) {
    this.flames = new Flames(11 + 7 * (PLACES as readonly string[]).indexOf(section.id));
    this.flames.spat = (at) => this.spit?.(at);
    const worn = occasion && wornOn(occasion);
    const flower = garlandOn(section.id, daily, occasion);
    this.petal = PETALS[worn?.falls ?? flower] ?? PETALS["marigold"]!;
    this.shrine = new Shrine(carvedStone(), marble());
    this.cloth = new Cloth(worn?.cloth ?? section.id);
    this.vessel = VESSELS[vessel]();
    this.hanging = vessel === "hanging" ? new Hanging() : undefined;
    this.group.add(this.shrine.group, this.ledge, this.cloth.mesh, this.plinth, this.vessel.group, this.letter.group, this.todays, this.stick.group, this.bell.group, this.forming);
    this.forming.renderOrder = 7;
    this.given.group.visible = false;
    if (section.id === WHITE.at) this.todays.add((this.white = new WhiteFlower()).group);
    if (worn && !glass) {
      const wreath = wreathOn(section.id, daily, occasion);
      this.festive = new Festive(worn, wreath ? [wreath] : [], dayNumber(new Date()));
      this.group.add(this.festive.group);
    }
    if (glass) {
      const pane = new Mesh(archFace(), darkGlass());
      pane.position.z = 0.004;
      this.shrine.group.add(pane);
    } else {
      this.portrait = new Portrait(section.querySelector<HTMLImageElement>(".picture img")!);
      this.garland = new Garland(flower, dayNumber(new Date()) * 31 + 7, (at, pace) => this.shed?.(at, pace));
      this.keepsake = KEEPS[section.id]?.();
      this.strewn = new Strewn(flower, dayNumber(new Date()) + 3, STREWN);
      this.group.add(this.portrait.mesh, this.garland.group, this.strewn.mesh);
      if (this.keepsake) this.group.add(this.keepsake.group, this.votive);
    }
  }

  isFree(x: number, y: number): boolean {
    const { picture } = this;
    return picture !== undefined && !(Math.abs(x - middle(picture)) < across(picture) * 0.66 && y < picture.top + across(picture) * 0.34);
  }

  async ready(): Promise<void> {
    await Promise.all([marbleReady(), this.cloth.ready(), this.portrait?.ready(), this.keepsake?.ready?.()]);
  }

  private pane(what: string): Pane | undefined {
    const box = this.section.querySelector(what)?.getBoundingClientRect();
    return box?.width ? paneOf(box, this.window) : undefined;
  }

  setOut(window: Window, eye: Eye): void {
    this.window = window;
    this.eye = eye;
    this.wide = window.wide / window.high;
    const [picture, front, lamp] = [this.pane(".picture"), this.pane(".front"), this.pane(".lamp")];
    if (!picture || !front || !lamp) return;
    this.picture = picture;
    const top = seenAt({ x: 0, y: front.top }, LEDGE, eye).y;
    this.shrine.stand(picture);
    this.portrait?.stand(picture);
    this.garland?.hang(picture, this.wide);
    this.ledge.scale.set(this.wide + 1, 0.6, DEEP);
    this.ledge.position.set(0, top - 0.603, LEDGE - 0.012);
    this.cloth.lay({ wide: this.wide, top, edge: LEDGE, back: LEDGE - DEEP, low: seenAt({ x: 0, y: front.bottom + 0.006 }, LEDGE, eye).y, seenAt: 0.5 - front.bottom });
    const under = picture.bottom - across(picture) * FRAME * 0.6;
    this.plinth.visible = under > top + 0.002;
    this.plinth.scale.set(across(picture) * 1.42, Math.max(0.001, under - top), 0.16);
    this.plinth.position.set(middle(picture), top, 0.05);
    this.plinth.material.uniforms["uTall"]!.value = under - top;
    this.plinth.material.uniforms["uUpper"]!.value = under;

    /* The lamp stands on the ledge at whatever depth lets its flame be where the page says. If it hangs, it is over the ledge. */
    const size = tall(lamp) * 0.72;
    const seen = lamp.bottom + tall(lamp) * 0.24;
    const reach = this.hanging ? 0.94 : (top - eye.y) / (seen - eye.y - -this.vessel.foot * size);
    const z = eye.far * (1 - reach);
    const at = seenAt({ x: middle(lamp), y: seen }, z, eye);
    this.wick = { x: at.x, y: at.y, z, size: size * reach, reach: REACH, power: 1.15 };
    this.vessel.group.position.set(at.x, at.y, z);
    this.vessel.group.scale.setScalar(size * reach);

    const letter = this.pane("[data-thing=letter]");
    this.letter.group.visible = letter !== undefined;
    const standing: Placed[] = [{ ...at, z, scale: size }];
    if (letter) {
      standing.push(onTop(letter, top, eye));
      put(this.letter, standing.at(-1)!, eye);
    }
    const keepsake = this.keepsake && this.pane("[data-thing=keepsake]");
    if (this.keepsake) this.keepsake.group.visible = keepsake !== undefined;
    if (keepsake) {
      standing.push(onTop(keepsake, top, eye));
      const kept = standing.at(-1)!;
      put(this.keepsake!, kept, eye);
      /* On a narrow window it stands halfway to the letter. */
      const halfway = letter ? seenAt({ x: (letter.right + keepsake.left) / 2, y: letter.bottom }, kept.z, eye).x : -Infinity;
      const lamp = { x: Math.max(kept.x - kept.scale * 0.74, halfway), y: top + VOTIVE * 0.33, z: kept.z + 0.012, size: VOTIVE };
      this.votiveAt = lamp;
      this.votive.position.set(lamp.x, lamp.y, lamp.z);
      this.votive.scale.setScalar(VOTIVE);
      standing.push({ ...lamp, scale: VOTIVE });
    }
    const bell = this.pane("[data-thing=bell]");
    this.bell.group.visible = bell !== undefined;
    if (bell) {
      const foot = onTop(bell, top, eye);
      const size = tall(bell) * BELL.tall;
      const at = (high: number): number => seenAt({ x: 0, y: high }, foot.z, eye).y;
      this.bell.setOut(foot, { x: foot.x, y: at(BELL.from), z: foot.z }, at(bell.bottom + tall(bell) * BELL.hangs), size);
      standing.push({ ...foot, scale: size });
    }
    const flower = this.beside(picture, letter, top);
    put(this.given, flower, eye);
    this.white?.group.position.set(seenAt({ x: WHITE.across * this.wide, y: 0 }, WHITE.z, eye).x, top - WHITE.under, WHITE.z);
    this.white?.group.scale.setScalar(Math.min(WHITE.size, this.wide * WHITE.share));
    this.strewAgain = () => this.strewn?.lay(this.strew(picture, top, this.given.group.visible ? [...standing, flower] : standing));
    this.strewAgain();
    this.festive?.setOut({ wreathed: [picture], lines: [this.frontEdge(top)], at: LEDGE + 0.022, clear: [picture.right + 0.05, this.wide / 2], lamps: this.alongTheBack(picture, top), wide: this.wide });
    const incense = this.pane(".stick");
    this.stick.group.visible = incense !== undefined;
    this.stands = incense && { foot: onTop(incense, top, eye), high: (tall(incense) / across(incense)) * STICK };
    if (this.stands) put(this.stick, this.stands.foot, eye);
    this.floor = 0.5 - front.top - 0.02;
    this.forming.position.set(middle(picture), picture.bottom + tall(picture) * 0.55, 0.02);
    this.forming.scale.setScalar(across(picture) * 0.33);
  }

  /** The flower of the day lies at the back of the table, with his land behind it: between the letter and what is his, or on a narrow window beside his picture. */
  private beside(picture: Pane, letter: Pane | undefined, top: number): Placed {
    const isNarrow = this.wide < 0.8;
    const from = isNarrow || !letter ? picture.right + across(picture) * FRAME : letter.right;
    const until = isNarrow || !this.votiveAt ? this.wide / 2 : seenFrom(this.votiveAt, this.eye).x;
    const scale = Math.min(GIVEN.wide, (until - from) * GIVEN.fills);
    return { x: seenAt({ x: (from + until) / 2, y: 0 }, GIVEN.z, this.eye).x - scale * GIVEN.head, y: top, z: GIVEN.z, scale };
  }

  private lay(flower: Bloom | undefined, life: () => Life): void {
    const { given } = this;
    if (given.group.visible !== (flower !== undefined)) {
      given.group.visible = flower !== undefined;
      this.strewAgain();
    }
    this.loosens = undefined;
    if (!flower) return;
    given.open = flower.open;
    given.lit = flower.light;
    given.become(flower.name, flower.seed, flower.gone);
    given.be({ stir: 0, near: 0, open: 0 }, life());
    const { x, y, z } = given.light.getWorldPosition(this.spot);
    this.loosens = { name: flower.name, many: given.loose, light: flower.holds ? 1 : 0, from: { x, y, z, wide: given.group.scale.x } };
  }

  get loosened(): Loosened | undefined {
    return this.loosens;
  }

  /** It burns for itself, and while somebody sits here it is the time they have left. */
  private burnIncense({ left, glows } = { left: 1, glows: 1 }): void {
    this.tip = undefined;
    this.stick.glows = left ? glows : 0;
    if (!this.stands || !left) return;
    const { foot, high } = this.stands;
    const now = high * left;
    this.stick.stand(now, LEANS);
    const end = seenFrom({ x: foot.x + foot.scale * now * LEANS, y: foot.y + foot.scale * (now + 0.06), z: foot.z }, this.eye);
    this.tip = { at: [end.x + this.wide / 2, 0.5 - end.y], z: foot.z };
  }

  /** The table's front edge, as the window shows it. */
  private frontEdge(top: number): Point[] {
    const { y } = seenFrom({ x: 0, y: top, z: LEDGE }, this.eye);
    return [[-this.wide / 2 - 0.05, y], [this.wide / 2 + 0.05, y]];
  }

  private alongTheBack(picture: Pane, top: number): Lying[] {
    const [from, to] = [picture.right + 0.07, this.wide / 2 - 0.03];
    const many = Math.max(1, Math.round((to - from) / ROW.apart));
    return Array.from({ length: many + 1 }, (_, i): Lying => ({ x: seenAt({ x: from + ((to - from) * i) / many, y: 0 }, ROW.z, this.eye).x, y: top + ROW.size * 0.33, z: ROW.z, size: ROW.size }));
  }

  /** Flowers lie thickest at his feet, and nowhere under a thing that stands there. */
  private strew(picture: Pane, top: number, standing: Placed[]): Lying[] {
    const random = seeded(dayNumber(new Date()) + 11);
    const spots: Lying[] = [];
    const many = Math.min(STREWN, Math.round(this.wide * 22));
    for (let tries = 0; spots.length < many && tries < many * 12; tries += 1) {
      const near = random() ** 1.7;
      const x = picture.left - 0.03 + near * (this.wide / 2 - picture.left);
      const under = x < picture.right + 0.07;
      const z = (under ? 0.155 : -0.06) + random() * (LEDGE - 0.02 - (under ? 0.155 : -0.06));
      if (standing.some((one) => Math.abs(one.x - x) < one.scale * 0.62 && z < one.z + 0.03) || spots.some((one) => Math.hypot(one.x - x, one.z - z) < 0.024)) continue;
      spots.push({ x, y: top, z, size: 0.017 });
    }
    return spots;
  }

  private burn(telling: Telling, passed: number): Burning[] {
    const { wick, eye } = this;
    if (!wick) return [];
    const at = seenFrom(wick, eye);
    if (this.hanging) {
      if (passed) this.hanging.step(room.from(0, 0).at(at.x + this.wide / 2, 0.5 - at.y)[0], passed);
      this.vessel.swing?.(this.hanging.swing);
      at.x += Math.sin(this.hanging.swing) * wick.size * 7.5;
    }
    const swung = this.hanging ? { ...wick, x: wick.x + Math.sin(this.hanging.swing) * wick.size * 7.5 } : wick;
    const lit = telling.lit[0] ?? 1;
    const votive = this.votiveAt && { ...this.votiveAt, lit: Math.min(1, lit), reach: 0.4, power: 0.6 };
    return this.flames.burn([{ ...swung, lit }, ...(votive ? [votive] : [])], [at, ...(votive ? [seenFrom(votive, eye)] : [])], this.wide, passed);
  }

  /** Where its lamp's flame is just now. */
  get place(): Omit<Wick, "lit"> | undefined {
    return this.wick;
  }

  step(telling: Telling, passed: number): Stepped {
    this.shrine.shine = (telling.lit[0] ?? 1) * 0.42;
    const living = (name: string, { group }: Pick<Thing, "group">) => {
      const { x, y } = seenFrom(group.position, this.eye);
      return this.alive.at(name, x + this.wide / 2, 0.5 - y, passed);
    };
    this.letter.be(telling.mood("letter"), living("letter", this.letter));
    this.keepsake?.be(telling.mood("keepsake"), living("keepsake", this.keepsake));
    this.lay(telling.given, () => living("given", this.given));
    if (this.white) this.white.be(telling.white ?? 0, living("white", this.white));
    this.stick.be(telling.mood("incense"));
    if (telling.bell) {
      const { x, y } = seenFrom(this.bell.middle, this.eye);
      this.bell.step(telling.bell, telling.mood("bell"), this.alive.at("bell", x + this.wide / 2, 0.5 - y, passed).gust, passed);
    }
    this.burnIncense(telling.sitting);
    show(this.forming, telling.glass);
    this.garland?.step(this.eye, this.wide, passed);
    this.cloth.step(passed);
    const { held, plate } = telling;
    this.portrait?.be({
      dim: 0,
      hand: held && { ...onWindow(held, this.window), near: 0.5 },
      ...(plate && { blank: plate.blank, asked: { ...onWindow(plate, this.window), far: plate.asked } }),
    });
    const small = this.festive?.step(this.eye, this.wide, telling.lit[0] ?? 1, passed, 1 - air.uCalm.value, this.shed) ?? [];
    return { burning: [...this.burn(telling, passed), ...small], tip: this.tip, floor: this.floor };
  }

  flame() {
    return this.flames.flame(0);
  }

  flare(): void {
    this.flames.flare();
  }

  discard(): void {
    this.portrait?.discard();
  }
}
