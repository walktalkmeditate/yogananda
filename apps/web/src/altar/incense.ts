import { altarDay, ashOf, bellsOf, hourOfDay, inWords, isSat, leftOf, type Prasad, prasadOf, type Ring, type Sat, satFor, setOn, type Setting, settingIn, type SkyYear, type Standing, standingOf, STICK, type Stick, USUAL, withSat, yearsOf } from "@yogananda/core";
import { SETTLES_S } from "../sound/bells.ts";
import type { BellNow } from "../world/telling.ts";
import { keep, recall } from "./keep.ts";

/** Its ashes lie there this long after it is out, unless they are touched. Then a new one stands in their place. */
const ASHES_MS = 30 * 60_000;
/** A bell nobody has touched. */
const NEVER = -1;
/** A sitting that began longer ago than this was on another day. */
const A_DAY_MS = 86_400_000;

interface Device {
  recall<T>(key: string, otherwise: T): T;
  keep(key: string, value: unknown): void;
  now(): number;
  /** In minutes: how far the clock here was ahead of UTC at a moment. */
  ahead(at: number): number;
}

/** The first bell, one on the way, or the last. */
export type Which = "first" | "through" | "last";

/** Somebody's incense, and the sitting it is the time of. It burns by the clock, whether or not the page is open. */
export class Sitting {
  setting: Setting;
  private stick: Stick | undefined;
  private readonly touchedAt = new Map<number, number>();

  constructor(private readonly device: Device) {
    const before = device.recall("incense-length", USUAL.minutes);
    this.setting = settingIn(device.recall<unknown>("sit", null)) ?? { ...USUAL, minutes: before };
    this.stick = device.recall<Stick | null>("incense", null) ?? undefined;
    this.lookUp();
  }

  /** What was lit, set and sat on another page in the meantime. A browser that keeps nothing has nothing to tell. */
  catchUp(): void {
    const stick = this.device.recall<Stick | null | undefined>("incense", undefined);
    if (stick !== undefined) this.stick = stick ?? undefined;
    this.setting = settingIn(this.device.recall<unknown>("sit", null)) ?? this.setting;
    this.lookUp();
  }

  private lookUp(): void {
    const sats = this.device.recall<unknown[]>("sats", []).filter(isSat);
    const now = this.device.now();
    this.sky = yearsOf(sats, now, this.device.ahead(now)).at(-1);
    this.ash = ashOf(sats);
    this.lately = sats.filter(({ at }) => now - at < A_DAY_MS);
  }

  /** From when to when they sat on this day of the altar, in its hours. A stick that still burns ends later than now. */
  get today(): [from: number, to: number][] {
    const day = altarDay(new Date(this.device.now()));
    const now = this.stick && !this.stick.isKept ? [this.stick] : [];
    return [...this.lately, ...now].flatMap(({ at, minutes }) => {
      const began = new Date(at);
      const from = hourOfDay(began);
      return altarDay(began) === day ? [[from, from + minutes / 60] as [number, number]] : [];
    });
  }

  /** What has come back from all the times they sat, as it lies there this morning. */
  get prasad(): Prasad {
    const now = this.device.now();
    return prasadOf(this.device.recall<unknown[]>("sats", []).filter(isSat), now, this.device.ahead(now));
  }

  get hasSky(): boolean {
    return this.sky !== undefined;
  }

  /** Whether they have ever set how they like to sit. */
  get isSet(): boolean {
    return this.device.recall<unknown>("sit", null) !== null;
  }

  /** This year of their sittings, if there is any, and how much ash all of them have left. */
  sky: SkyYear | undefined;
  ash = 0;
  private lately: Sat[] = [];

  get lit(): Stick | undefined {
    return this.stick;
  }

  get left(): number {
    return this.stick ? leftOf(this.stick, this.device.now()) : 0;
  }

  /** How long ago it went out, in seconds. Less than nothing while it burns, and nothing at all if it was never lit. */
  get outFor(): number | undefined {
    return this.stick && (this.device.now() - this.stick.at) / 1000 - this.stick.minutes * 60;
  }

  get burns(): boolean {
    return (this.outFor ?? 0) < 0;
  }

  /** Whether only ashes are left of it. */
  get isOut(): boolean {
    const out = this.outFor ?? NEVER;
    return out >= 0 && out * 1000 <= ASHES_MS;
  }

  get standing(): Standing {
    return this.stick && (this.burns || this.isOut) ? standingOf(this.stick.minutes, this.left) : standingOf(this.setting.minutes, this.setting.minutes);
  }

  /** Its bells, as they hang or lie now. A thread without one is there as well, until the stick is lit. */
  get bells(): BellNow[] {
    const { setting, burns, isOut } = this;
    const minutes = burns || isOut ? this.stick!.minutes : setting.minutes;
    const passed = burns || isOut ? (this.device.now() - this.stick!.at) / 1000 : -Infinity;
    return bellsOf({ ...setOn(setting, { minutes }), first: setting.first ?? "temple", last: setting.last ?? "yoga" }).map(({ at, ring }, i, all): BellNow => {
      const onCup = i === all.length - 1;
      const own = i === 0 ? setting.first : onCup ? setting.last : ring;
      const { heights, burning } = standingOf(minutes, minutes - at);
      const fallen = passed - (at ? at * 60 : SETTLES_S);
      const touched = this.touchedAt.has(i) ? (this.device.now() - this.touchedAt.get(i)!) / 1000 : NEVER;
      return { ring: own, stick: burning, height: onCup ? 0 : heights[burning]!, onCup, swung: onCup && fallen >= 0 ? fallen : touched, fallen: onCup || !own ? NEVER : fallen };
    });
  }

  /** Changes how it is set, for this time and the next. */
  set(some: Partial<Setting>): void {
    this.setting = settingIn({ ...this.setting, ...some })!;
    this.device.keep("sit", this.setting);
  }

  /** Hangs another bell there, or none. */
  change(which: Which, ring: Ring | undefined): void {
    this.set({ [which]: ring });
  }

  touched(bell: number): void {
    this.touchedAt.set(bell, this.device.now());
  }

  /** `by` is the master at whose own altar it is lit, if it isn't the one of all five. */
  light(by?: string): void {
    this.look();
    this.touchedAt.clear();
    this.put({ at: this.device.now(), minutes: this.setting.minutes, ...(by !== undefined && { by }) });
  }

  /** The altar where somebody sits, or has just sat. */
  get place(): string {
    return (this.burns || this.isOut ? this.stick?.by : undefined) ?? "altar";
  }

  /** How much is left where there is one stick for all of it, as a share of a whole one. More than an hour burns down a whole one slowly. */
  get share(): number {
    return this.stick ? this.left / Math.max(STICK.whole, this.stick.minutes) : 0;
  }

  /** A stick that burns can only be broken shorter. */
  shorten(left: number): void {
    if (!this.stick || !this.burns || left >= this.left) return;
    this.put({ ...this.stick, minutes: this.stick.minutes - this.left + Math.max(0, left) });
  }

  /** Puts it out. What was sat counts. */
  end(): void {
    if (!this.stick || !this.burns) return;
    this.put({ ...this.stick, minutes: (this.device.now() - this.stick.at) / 60_000 });
    this.look();
  }

  /** Keeps the sitting, if it is over. Once is enough: whoever takes it out of their sky doesn't want it back. */
  look(): void {
    if (!this.stick || this.burns || this.stick.isKept) return;
    /* It may have been put out on another page before that. */
    this.catchUp();
    const { stick } = this;
    if (!stick || this.burns || stick.isKept) return;
    const sats = withSat(this.device.recall<Sat[]>("sats", []), { at: stick.at, minutes: satFor(stick, this.device.now()), ahead: this.device.ahead(stick.at), ...(stick.by !== undefined && { by: stick.by }) });
    this.device.keep("sats", sats);
    this.put({ ...stick, isKept: true });
    this.lookUp();
  }

  /** Puts a new one where the last one burned down. */
  clear(): void {
    this.look();
    this.put(undefined);
  }

  private put(stick: Stick | undefined): void {
    this.stick = stick;
    this.device.keep("incense", stick ?? null);
  }

  /** What someone who can't see how tall it stands is told. */
  get inWords(): string {
    const capital = (words: string) => words[0]!.toUpperCase() + words.slice(1);
    return this.burns ? `Burning, with ${inWords(this.left)} left` : this.isOut ? "Burned out" : `${capital(inWords(this.setting.minutes))}, not lit`;
  }

  /** The next five minutes from here, up or down. */
  next(way: 1 | -1): number {
    const fives = (this.burns ? this.left : this.setting.minutes) / STICK.every;
    return (way > 0 ? Math.floor(fives) + 1 : Math.ceil(fives) - 1) * STICK.every;
  }
}

/** The incense of whoever uses this browser. */
export const incenseHere = (): Sitting => new Sitting({ recall, keep, now: Date.now, ahead: (at) => -new Date(at).getTimezoneOffset() });
