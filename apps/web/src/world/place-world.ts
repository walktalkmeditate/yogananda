import { type BufferGeometry, InstancedMesh, type Material, type Mesh, Scene, Vector3 } from "three";
import { type Aloft, hangs, type Point } from "@yogananda/core";
import { room } from "../scenes/room.ts";
import { air, cloudOver, setHour, smooth } from "./air.ts";
import { type Burning, Fires } from "./fire.ts";
import type { Land, Now } from "./land/land.ts";
import type { Window } from "./layout.ts";
import { Loose } from "./loose.ts";
import type { Seen } from "./picture.ts";
import { makeSky } from "./sky.ts";
import type { Stand } from "./stand.ts";
import { Taken } from "./taken.ts";
import { shareShaders } from "./stuff.ts";
import type { Story, Telling } from "./telling.ts";
import type { Spot3, Touch } from "./land/land.ts";
import { type Drift, type Eye, type MoonSeen, seenAcross, seenAt, seenFrom, type SheetSeen, towardMoon, withinSheets } from "./window-camera.ts";

/** How far the eye is from the window, in window heights. A narrow window is looked through from nearer, so that more is seen. */
const [FAR, FAR_UPRIGHT] = [1.5, 1.15];
/** How far the eye moves with a hand, and how slowly it follows. */
const LOOKS = { across: 0.07, up: 0.035, follows: 0.9 };
/** How far it goes as far as somebody turns their phone. That is their own head's way around a lamp, so the eye is there at once. */
const TURNS = { across: 0.2, up: 0.035 };
/** It stops this much before the land ends. */
const SPARE = 0.02;
/** The eye is never quite still, so there is depth without a hand. */
const DRIFTS = { across: 0.012, up: 0.005 };

/** Where the moon's light comes from in a place whose sky doesn't show it. */
const BEHIND: [number, number, number] = [0, 0.3, 0.95];

/** A story has a moon of its own, nearly full, whatever the moon is tonight. */
const STORYS_MOON = 0.45;
/** It comes up in the evening and goes down before the morning. By day it is this far below the land. */
const BELOW = 0.9;
const storysMoon = (hour: number): number => Math.max(smooth(18.2, 21.5, hour), 1 - smooth(3.5, 6, hour));
/** Behind the voice the moon stands to one side, clear of whoever comes out of the dark. */
const ASIDE: MoonSeen = { wide: [0.17, 0.13], upright: [0.17, 0.075] };

/** The lamps of others who sit now, over the altar: how far off the nearest and the farthest hang, how tall their flames are seen, in window heights, how far they sway, and how much of their light is left by day. */
const ABOVE = { near: 2.2, far: 4.4, tall: [0.011, 0.021] as const, sways: 0.0016, byDay: 0.4 };

/** What the page knows of the world outside, on every frame. */
export interface Moment {
  hour: number;
  month: number;
  still: number;
  /** Where the visitor looks from, -1 to 1 across and up: a pointer, and the phone that they turn in their hand. */
  looks: { x: number; y: number };
  turned?: { x: number; y: number };
}

/** A place as it is drawn: its altar, the land behind it, and all that is loose in its air. */
export class PlaceWorld {
  readonly scene = new Scene();
  private readonly fires = new Fires();
  private readonly loose: Loose;
  private readonly taken = new Taken();
  private readonly base: Eye = { x: 0, y: 0, far: FAR };
  private readonly lean = { x: 0, y: 0 };
  /** How far the eye can go to each side as a phone is turned, until the land ends. */
  private reach: [left: number, right: number] = [0, 0];
  private wide = 1;
  private burning: Burning[] = [];
  private readonly hung = new Map<string, Aloft | undefined>();
  private moment: Moment = { hour: 12, month: 1, still: 0, looks: { x: 0, y: 0 } };
  private told: Now | undefined;
  private story: Story | undefined;
  private offered: Telling["offered"] = [];
  private arati = 0;
  private inward = 0;
  private hidden = 0;

  constructor(
    readonly stand: Stand,
    readonly land: Land,
  ) {
    this.loose = new Loose({ petal: stand.petal, snow: (land.snow ?? false) && !stand.bare, blaze: land.blaze !== undefined });
    stand.shed = (at, pace) => this.loose.shed(at, pace);
    stand.spit = (at) => this.loose.spit(at);
    this.scene.add(makeSky(), land.group, stand.group, this.loose.group, this.fires.mesh);
    shareShaders(this.scene);
  }

  setOut(window: Window): void {
    this.wide = window.wide / window.high;
    this.base.far = this.wide < 0.8 ? FAR_UPRIGHT : FAR;
    this.base.y = this.land.fit(this.wide, this.base.far, this.stand.bare ?? false);
    this.stand.setOut(window, this.base);
    const [left, right] = withinSheets(this.sheets(), this.wide, this.base.far);
    this.hung.clear();
    this.reach = [Math.max(-TURNS.across, Math.min(0, left + SPARE)), Math.min(TURNS.across, Math.max(0, right - SPARE))];
  }

  /** The photographs behind the altar, as they stand now. */
  private sheets(): SheetSeen[] {
    const sheets: SheetSeen[] = [];
    const { far } = this.base;
    this.land.group.updateMatrixWorld(true);
    this.land.group.traverse((one) => {
      const cut = one.userData["cut"] as [left: boolean, right: boolean] | undefined;
      if (!cut) return;
      const points = (one as Mesh<BufferGeometry>).geometry.getAttribute("position");
      const all = Array.from({ length: points.count }, (_, i) => new Vector3().fromBufferAttribute(points, i).applyMatrix4(one.matrixWorld)).sort((a, b) => seenAcross(a, far) - seenAcross(b, far));
      const [left, right] = [all[0]!, all.at(-1)!];
      sheets.push({ left: { x: left.x, z: left.z, isCut: cut[0] }, right: { x: right.x, z: right.z, isCut: cut[1] } });
    });
    return sheets;
  }

  /** The place as the eye sees it when nothing leans. */
  get eye(): Eye {
    return this.base;
  }

  get now(): Eye {
    const { x, y } = this.moment.turned ?? { x: 0, y: 0 };
    const [left, right] = this.reach;
    const across = this.lean.x + Math.abs(x) * (x < 0 ? left : right);
    return { ...this.base, x: this.base.x + (x ? Math.max(left, Math.min(right, across)) : across), y: this.base.y + this.lean.y + y * TURNS.up };
  }

  step(telling: Telling, moment: Moment, passed: number): void {
    this.moment = moment;
    this.arati = telling.arati;
    this.inward = telling.inward;
    this.hidden = telling.hidden ?? 0;
    this.story = telling.story;
    if (telling.story) this.land.tell?.(telling.story);
    const time = air.uTime.value;
    if (passed) {
      const follow = 1 - Math.exp(-passed / LOOKS.follows);
      const awake = 1 - room.calm;
      const [x, y] = [DRIFTS.across * Math.sin(time * 0.17) * awake + moment.looks.x * LOOKS.across, DRIFTS.up * Math.sin(time * 0.13 + 2) * awake + moment.looks.y * LOOKS.up];
      this.lean.x += (x - this.lean.x) * follow;
      this.lean.y += (y - this.lean.y) * follow;
    }
    const now: Now = { time, passed, day: air.uDay.value, stars: air.uStars.value, lamps: air.uLamps.value, month: moment.month, still: moment.still, feast: telling.feast, wide: this.wide, eye: this.base };
    this.told = now;
    this.offered = telling.offered;
    this.land.step?.(now);
    const { burning, tip, floor } = this.stand.step(telling, passed);
    this.takePetals(now);
    const blaze = this.land.blaze?.();
    const fire = blaze && this.fromCorner(seenFrom(blaze, this.base));
    this.loose.step({ tip, blaze: fire && { at: fire, z: blaze.z }, floor, glimmers: this.land.glimmers?.(now) ?? [] }, this.wide, this.base, passed);
    if (fire && passed) room.warm(fire[0] * room.high, (fire[1] - 0.03) * room.high, 0.5, passed);
    const inLand = this.land.burning?.(now, this.stand.hosts ? [] : telling.offered) ?? [];
    this.burning = [...burning, ...(this.hidden ? inLand.map((one) => ({ ...one, lit: one.lit * (1 - this.hidden) })) : inLand)];
    if (telling.held) this.burning.push(this.held(telling.held));
    this.burning.push(...this.above(telling, now));
  }

  /** Behind all that stands on the altar, so that none of them is ever before a picture. */
  private above({ company = [], inward }: Telling, { time, day }: Now): Burning[] {
    const shows = 1 - (1 - ABOVE.byDay) * day * (1 - inward);
    return company.flatMap(({ id, lit }, i): Burning[] => {
      if (!this.hung.has(id)) this.hung.set(id, hangs(id, this.wide, (x, y) => this.stand.isFree?.(x, y) ?? false));
      const hung = this.hung.get(id);
      if (!hung) return [];
      const z = -(ABOVE.far + (ABOVE.near - ABOVE.far) * hung.near);
      const size = ABOVE.tall[0] + (ABOVE.tall[1] - ABOVE.tall[0]) * hung.near;
      const { x, y } = seenAt({ x: hung.x + ABOVE.sways * Math.sin(time * 0.43 + hung.x * 40), y: hung.y }, z, this.base);
      return [{ x, y, z, size: (size * (this.base.far - z)) / this.base.far, lean: 0, height: 1, lit: lit * shows, seed: 100 + i * 3 + hung.near * 50 }];
    });
  }

  /** In the evening the land takes the petals of the flower that was given to its master. */
  private takePetals(now: Now): void {
    const { land, taken } = this;
    const { loosened } = this.stand;
    if (!loosened || !land.takes) return taken.rest();
    if (taken.become(loosened.name)) (this.stand.todays ?? this.scene).add(taken.mesh!);
    taken.step(loosened, (nth) => land.takes!(nth, now), now);
  }

  /** The flame in a hand is drawn over the page, but its light falls on the altar. */
  private held({ x, y, size, glow }: NonNullable<Telling["held"]>): Burning {
    const high = room.high;
    return { x: x / high - this.wide / 2, y: 0.5 - y / high, z: 0.2, size: (size / high) * 0.01, lean: 0, height: 1, lit: 1, glow, seed: 77, reach: 0.8, power: 1.6 };
  }

  private fromCorner({ x, y }: { x: number; y: number }): Point {
    return [x + this.wide / 2, 0.5 - y];
  }

  private along(x: number, y: number, kind: Touch["kind"]): Touch {
    return { eye: this.now, x: x / room.high - this.wide / 2, y: 0.5 - y / room.high, kind };
  }

  /** Where in the land a lamp stands that is let go at this point of the page, in pixels. */
  landing(x: number, y: number): Point | undefined {
    return this.land.landing?.(this.along(x, y, "up"));
  }

  /** The visitor touches the land at this point of the page. */
  touch(x: number, y: number, kind: Touch["kind"]): boolean {
    return this.land.touch?.(this.along(x, y, kind)) ?? false;
  }

  /** The places that have a story, where they are seen on the page. */
  spots(): Record<string, { x: number; y: number }> {
    if (!this.told) return {};
    const lamp = this.land.lampStands?.(this.told, this.offered);
    const all: Record<string, Spot3> = { ...this.land.spots?.(this.told), ...(lamp && { lamp: { ...lamp, y: lamp.y + 0.3 } }) };
    return Object.fromEntries(Object.entries(all).map(([name, spot]) => {
      const { x, y } = seenFrom(spot, this.now);
      return [name, { x: (x + this.wide / 2) * room.high, y: (0.5 - y) * room.high }];
    }));
  }

  /** How far everything here has melted into light, 0 to 1. */
  get melted(): number {
    return this.story?.melts || ((this.told && this.land.melted?.(this.told)) ?? 0);
  }

  shed(at: Point, pace: Point): void {
    this.loose.shed(at, pace);
  }

  /** Gives back what the graphics card holds for it. The photographs that others share stay. */
  discard(): void {
    this.stand.discard();
    this.land.letGo?.();
    this.scene.traverse((one) => {
      if (one instanceof InstancedMesh) one.dispose();
      const { geometry, material } = one as Mesh<BufferGeometry, Material>;
      geometry?.dispose();
      if (material) for (const part of [material].flat()) part.dispose();
    });
  }

  /** Ready to be drawn, with the view as far on its way as `drift` says. */
  seen(drift?: Drift): Seen {
    return {
      scene: this.scene,
      eye: this.now,
      water: this.land.water,
      ...(drift && { drift }),
      prepare: () => {
        const moon = this.land.moon && (this.stand.bare ? (this.land.aside ?? ASIDE) : this.land.moon);
        const hour = this.land.always ?? this.moment.hour;
        const [x, y, z] = moon ? towardMoon(moon, this.wide, this.base) : BEHIND;
        setHour(hour, this.land.facing, this.land.weather, this.stand.bare ? [x, y - BELOW * (1 - storysMoon(hour)), z] : [x, y, z], this.stand.bare ? STORYS_MOON : undefined);
        if (this.story?.clouds) cloudOver(this.story.clouds);
        for (const light of [air.uZenith, air.uHorizon, air.uSunlight, air.uGlow]) light.value.multiplyScalar((1 - 0.62 * this.arati) * (1 - 0.93 * this.inward) * (1 - this.hidden));
        air.uMoonlight.value *= (1 - 0.85 * this.inward) * (1 - this.hidden);
        air.uStars.value *= 1 - this.hidden;
        air.uSeen.value = 1 - this.hidden;
        this.fires.burn(this.burning);
      },
    };
  }
}
