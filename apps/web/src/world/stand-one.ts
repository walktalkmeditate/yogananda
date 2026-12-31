import { dayNumber, Hanging, type Point } from "@yogananda/core";
import { Group, Mesh } from "three";
import { room } from "../scenes/room.ts";
import { Cloth } from "./cloth.ts";
import { carvedStone, marble, marbleReady, slab, underCloth } from "./stone.ts";
import { FRAME, Shrine } from "./altar-stone.ts";
import type { Burning } from "./fire.ts";
import { Flames, type Wick } from "./flames.ts";
import { across, middle, onWindow, type Pane, paneOf, tall, type Window } from "./layout.ts";
import { Garland } from "./garland.ts";
import { formingEye, show } from "./lights-over.ts";
import { PETALS } from "./loose.ts";
import { archFace, Portrait } from "./portrait.ts";
import type { Stand, Stepped, Tip } from "./stand.ts";
import { stuff } from "./stuff.ts";
import type { Telling } from "./telling.ts";
import { onTop, put } from "./thing-places.ts";
import { Letter, Stick } from "./things.ts";
import { type Vessel, VESSELS } from "./vessels.ts";
import { type Eye, seenAt, seenFrom } from "./window-camera.ts";

/** Where the front edge of the ledge is, and how far back it goes. */
const [LEDGE, DEEP] = [0.24, 0.37];
const REACH = 0.85;
/** How much of a whole stick of incense stands beside a master's lamp. */
const STICK = 0.8;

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
  private readonly stick = new Stick();
  private readonly flames = new Flames(1);
  private readonly forming = formingEye();
  private wick: Omit<Wick, "lit"> | undefined;
  private tip: Tip | undefined;
  private readonly portrait: Portrait | undefined;
  private readonly garland: Garland | undefined;
  shed?: (at: Point, pace: Point) => void;
  private wide = 1;
  private floor = 0;
  private window: Window = { wide: 1, high: 1 };
  private eye: Eye = { x: 0, y: 0, far: 1.5 };

  constructor(
    private readonly section: HTMLElement,
    { vessel, flower, glass }: OneAltar,
  ) {
    this.petal = PETALS[flower] ?? PETALS["marigold"]!;
    this.shrine = new Shrine(carvedStone(), marble());
    this.cloth = new Cloth(section.id);
    this.vessel = VESSELS[vessel]();
    this.hanging = vessel === "hanging" ? new Hanging() : undefined;
    this.group.add(this.shrine.group, this.ledge, this.cloth.mesh, this.plinth, this.vessel.group, this.letter.group, this.stick.group, this.forming);
    this.forming.renderOrder = 7;
    if (glass) {
      const pane = new Mesh(archFace(), darkGlass());
      pane.position.z = 0.004;
      this.shrine.group.add(pane);
    } else {
      this.portrait = new Portrait(section.querySelector<HTMLImageElement>(".picture img")!);
      this.garland = new Garland(flower, dayNumber(new Date()) * 31 + 7, (at, pace) => this.shed?.(at, pace));
      this.group.add(this.portrait.mesh, this.garland.group);
    }
  }

  async ready(): Promise<void> {
    await Promise.all([marbleReady(), this.cloth.ready(), this.portrait?.ready()]);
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
    if (letter) put(this.letter, onTop(letter, top, eye));
    const incense = this.pane(".stick");
    this.stick.group.visible = incense !== undefined;
    this.tip = undefined;
    if (incense) {
      const foot = onTop(incense, top, eye);
      put(this.stick, foot);
      const high = (tall(incense) / across(incense)) * STICK;
      this.stick.stand(high, 0.1);
      this.stick.burns = true;
      const end = seenFrom({ x: foot.x + foot.scale * high * 0.1, y: foot.y + foot.scale * (high + 0.06), z: foot.z }, eye);
      this.tip = { at: [end.x + this.wide / 2, 0.5 - end.y], z: foot.z };
    }
    this.floor = 0.5 - front.top - 0.02;
    this.forming.position.set(middle(picture), picture.bottom + tall(picture) * 0.55, 0.02);
    this.forming.scale.setScalar(across(picture) * 0.33);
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
    return this.flames.burn([{ ...swung, lit: telling.lit[0] ?? 1 }], [at], this.wide, passed);
  }

  /** Where its lamp's flame is just now. */
  get place(): Omit<Wick, "lit"> | undefined {
    return this.wick;
  }

  step(telling: Telling, passed: number): Stepped {
    this.shrine.shine = (telling.lit[0] ?? 1) * 0.42;
    this.letter.be(telling.mood("letter"));
    this.stick.be(telling.mood("incense"));
    show(this.forming, telling.glass);
    this.garland?.step(this.eye, this.wide, passed);
    this.cloth.step(passed);
    const { held, plate } = telling;
    this.portrait?.be({
      dim: 0,
      hand: held && { ...onWindow(held, this.window), near: 0.5 },
      ...(plate && { blank: plate.blank, asked: { ...onWindow(plate, this.window), far: plate.asked } }),
    });
    return { burning: this.burn(telling, passed), tip: this.tip, floor: this.floor };
  }

  flame() {
    return this.flames.all[0]!;
  }

  flare(): void {
    this.flames.flare();
  }
}
