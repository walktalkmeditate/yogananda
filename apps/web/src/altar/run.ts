import { altarDay, asSpoken, carriedFlame, dayNumber, DOWN_THE_LINE_S, downTheLine, fallen, type Gift, giftNow, lampsAt, lightAfter, lightAt, lineOfTheDay, occasionOn, type Offering, ONE_ALTAR, placeOfZone, type Point, setLamp, Shy, SITTING_S, skyHour, starInStillness } from "@yogananda/core";
import { rename } from "../icons/names.ts";
import { attend } from "../line/deeds.ts";
import type { Spoken } from "../line/spoken.ts";
import { voice } from "../line/voice.ts";
import { lineFlame } from "../notes/others.ts";
import { SCENES } from "../scenes/index.ts";
import { room } from "../scenes/room.ts";
import { type Playing, play } from "../scenes/stage.ts";
import { StaysAwake } from "./awake.ts";
import { KINDS } from "./blossom.ts";
import { Carrying, type LetGo, type Stay } from "./carry.ts";
import { Garland } from "./garland.ts";
import { DayFlower } from "./gift.ts";
import { holdHandsTo } from "./hands.ts";
import { Incense } from "./stick.ts";
import { innerLight } from "./inner.ts";
import { keep, recall } from "./keep.ts";
import { passage } from "./passage.ts";
import { sizeOf } from "./setting.ts";
import { letItStand } from "./stand.ts";

const KINDLING_S = 1.7;
/** On the altar of five, the lamps are lit one after another, Jesus's first and then down the line. */
const KINDLING_ALL_S = 5.5;
const LIT_IN_ORDER = ["jesus", "babaji", "lahiri-mahasaya", "sri-yukteswar", "yogananda"];
const [NEXT_LAMP_MS, CATCHES_MS] = [935, 1540];
/** Each morning the lamps of the altar of five wait to be lit by hand. The first catches, and its flame goes on to the others. */
const FIRST_CATCHES_MS = 1000;
const BURN_OUT_MS = 6000;
const WAITING = "The lamps are waiting. Touch one to light them.";
/** On an altar that stands alone, words don't stay. */
const WORDS_STAY_MS = 9000;
/** How quickly the room dims around a flame that is lifted before the five, and how slowly it comes back, in seconds. */
const [DIMS_S, COMES_BACK_S] = [0.9, 2.2];
/** How much light is gone from a picture then, and from one whose lamp isn't lit. */
const [IN_ARATI, UNLIT] = [0.86, 0.8];
const FLAME_LEAVES_MS = 500;
/** How much a lamp gains when the voice is at its strongest. */
const BRIGHTER = 0.45;
/** On the last altar, how long to be still before the light starts to form, and how long it takes. */
const LIGHT = { waits: 5, comes: 11, goes: 1.4 };
/** The air settles around someone who sits still, and stirs again when they do. */
const HUSH = { waits: 4, comes: 14, goes: 1.5 };
/** A movement closes the star over the altar of five in this many seconds, whatever its own slow rhythm. */
const STAR_CLOSES_S = 2.5;
/** The lamps wait to be lit until the first altars are ready, but no longer than this for the second. */
const WAITS_MS = 1500;
const BETWEEN_SCENES_MS = 500;
/** The light is offered three times around, and then the eye over the altar opens for a while. */
const ROUNDS = 3;
const [WAKES_S, AWAKE_S, SLEEPS_S] = [1.4, 7, 3.5];
/** When the light offers itself: how long it takes to reach the altar, and to go around once. */
const [TO_THE_ALTAR_S, ONE_ROUND_S] = [1.3, 2.3];
const PETALS_A_ROUND = 11;
const BURNS = "Lit for twelve hours. Only you can see it.";

interface Told {
  at: string;
  title: string;
  text: string;
  sure: string;
  source: string;
}

const query = new URLSearchParams(location.search);
/** A day page shows its own day. On the altars, ?day= shows any other for a look. */
const askedDay = document.querySelector<HTMLElement>("[data-day]")?.dataset["day"] ?? query.get("day");
const today = (): Date => {
  const now = new Date();
  if (!askedDay) return now;
  const [month = 1, day = 1] = askedDay.split("-").map(Number);
  return new Date(now.getFullYear(), month - 1, day, now.getHours(), now.getMinutes());
};
/** The sun rises here about when it does outside, going by the city the device's clock is set to. */
const outside = placeOfZone(new Intl.DateTimeFormat().resolvedOptions().timeZone);
const clock = () => {
  const now = new Date();
  return outside ? skyHour(now, outside) : now.getHours() + now.getMinutes() / 60;
};
const askedHour = query.get("hour");
let hour = askedHour === null ? clock : () => Number(askedHour);
const hourOfTheClock = () => {
  if (hour !== clock) return hour();
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60;
};

const still = matchMedia("(prefers-reduced-motion: reduce)");
const smooth = (value: number) => {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
};
const furthest = () => document.documentElement.scrollHeight - innerHeight;
const find = <T extends HTMLElement>(within: ParentNode, selector: string) => within.querySelector<T>(selector)!;

/** Whether the first altars have been built and the lamps may be lit. */
let opened = false;
let offerings = recall<Offering[]>("lamps", []);
const carrying = new Carrying(() => still.matches);

class Altar {
  readonly id: string;
  readonly guru: string | undefined;
  readonly lamp: HTMLElement;
  private readonly lines: Spoken[];
  private readonly stories: Told[];
  /** When its lamp was lit, in the page's own time. The first two altars are burning already. */
  private litAt: number | undefined;
  /** On the altar of five: when each lamp caught, when they all began to burn down, and whether they are being lit now. */
  private readonly lampsLitAt = new Map<string, number>();
  private burnedOutAt: number | undefined;
  lighting = false;
  private quietens = 0;
  private plateInView = false;
  /** Whether its flame has gone up into the dark for a sitting, and since when. */
  private flameGone = { away: false, since: -Infinity };
  private wokenAt = -Infinity;
  /** The line it shows today. */
  line: Spoken;
  private readonly showDeeds: () => void;
  private readonly showOthers: ReturnType<typeof lineFlame>;
  private isShown = false;
  playing: Playing | undefined;

  constructor(readonly section: HTMLElement) {
    this.id = section.id;
    this.guru = section.dataset["guru"];
    this.lamp = section.querySelector<HTMLElement>(".icon.jesus [data-lamp]") ?? find(section, "[data-lamp]");
    this.lines = JSON.parse(find(section, "[data-lines]").textContent) as Spoken[];
    this.line = this.lines[0]!;
    this.stories = JSON.parse(find(section, "[data-stories]").textContent) as Told[];
    this.showDeeds = attend(find(section, ".deeds"), () => this.line, (words) => this.say(words));
    this.showOthers = lineFlame(find(section, "[data-line]"));
    if (this.id === "lahiri-mahasaya" && !recall("developed", false)) this.layPlate();
  }

  /** The first time, this picture is a blank plate until it has been lit and is in view. */
  private layPlate(): void {
    this.section.dataset["plate"] = "blank";
    new IntersectionObserver(
      ([entry]) => {
        this.plateInView = entry?.isIntersecting ?? false;
        this.develop();
      },
      { threshold: 0.6 },
    ).observe(find(this.section, ".picture"));
  }

  private develop(): void {
    if (this.section.dataset["plate"] !== "blank" || !this.plateInView || !this.isLit) return;
    this.section.dataset["plate"] = "developing";
    keep("developed", true);
  }

  kindle(): void {
    if (this.litAt !== undefined || !opened || this.waits) return;
    this.litAt = performance.now();
    if (this.holdsAll) LIT_IN_ORDER.forEach((id, i) => this.lampsLitAt.set(id, this.litAt! + i * NEXT_LAMP_MS));
    this.section.style.setProperty("--lit", "1");
    this.develop();
  }

  /** Whether it is morning at the altar of five, and nobody has lit it yet. */
  get waits(): boolean {
    return this.holdsAll && !tended;
  }

  /** The visitor has come to light the lamps this morning. */
  tend(): void {
    if (!this.waits || this.burnedOutAt !== undefined) return;
    tended = true;
    keep("tended", altarDay(new Date()));
    navigator.vibrate?.(12);
    this.nameOffering();
    this.say("");
  }

  /** Lights the first lamp, and carries its flame down the line of gurus to the last. */
  lightTheLamps(): void {
    this.tend();
    if (this.waits || this.litAt !== undefined) return;
    this.litAt = performance.now();
    this.section.style.setProperty("--lit", "1");
    notice();
    const catches = (id: string) => this.lampsLitAt.has(id) || this.lampsLitAt.set(id, performance.now());
    const finish = () => {
      LIT_IN_ORDER.forEach(catches);
      this.lighting = false;
      this.say(giftNow(gift, new Date()) ? "They burn until morning." : "They burn until morning. The flower is for whoever you like.");
      if (still.matches) refreshAll();
    };
    if (still.matches) return finish();
    this.lighting = true;
    catches(LIT_IN_ORDER[0]!);
    const lamps = LIT_IN_ORDER.map((id) => find(this.section, `[data-icon="${id}"] .lamp`));
    const seconds = DOWN_THE_LINE_S * (lamps.length - 1);
    const passingOn = { isLit: () => false, take() {}, round() {}, tapped() {}, letGo: () => true };
    setTimeout(() => {
      carrying.perform(this.id, lamps[0]!, passingOn, seconds, (along) => {
        const wicks = lamps.map((lamp): Point => {
          const { left, width, bottom, height } = lamp.getBoundingClientRect();
          return [left + width / 2, bottom - height * 0.24];
        });
        const { at, reached } = downTheLine(wicks, along * seconds);
        LIT_IN_ORDER.slice(0, reached + 1).forEach(catches);
        return { x: at[0], y: at[1] };
      });
      setTimeout(finish, seconds * 1000 + 200);
    }, FIRST_CATCHES_MS);
  }

  /** The lamps have burned down, and wait for the morning's flame. */
  burnOut(): void {
    this.burnedOutAt = performance.now();
    setTimeout(() => {
      this.litAt = this.burnedOutAt = undefined;
      this.lampsLitAt.clear();
      this.section.style.removeProperty("--lit");
      this.nameOffering();
      if (this.waits) this.say(WAITING);
      else this.kindle();
      notice();
      if (still.matches) refreshAll();
    }, still.matches ? 0 : BURN_OUT_MS);
  }

  /** While the lamps wait, the button that offers the light lights them first. */
  nameOffering(): void {
    if (!this.holdsAll) return;
    rename(find(this.section, "[data-offer]"), this.waits ? "Light the lamps" : "Offer the light");
    for (const lamp of this.section.querySelectorAll<HTMLElement>("[data-lamp]")) lamp.title = this.waits ? "Light the lamps" : "Take the flame and circle it before them";
  }

  get lit(): number {
    if (this.holdsAll) return (this.lamps.reduce((sum, lit) => sum + lit, 0) / ONE_ALTAR.length) * this.flameHere;
    if (still.matches) return 1;
    if (this.litAt === undefined) return 0;
    return smooth((performance.now() - this.litAt) / 1000 / KINDLING_S) * this.flameHere * this.voiced;
  }

  /** How far each of the five has caught, in the order they stand. */
  get lamps(): number[] {
    if (still.matches) return ONE_ALTAR.map(() => (this.waits ? 0 : 1));
    const now = performance.now();
    const left = this.burnedOutAt === undefined ? 1 : 1 - smooth((now - this.burnedOutAt) / BURN_OUT_MS);
    return ONE_ALTAR.map((id) => smooth((now - (this.lampsLitAt.get(id) ?? Infinity)) / CATCHES_MS) * left);
  }

  /** The lamp burns brighter with each word while its line is read aloud. */
  private get voiced(): number {
    return this.line.voice && voice.lately === this.line.voice ? 1 + BRIGHTER * voice.level : 1;
  }

  get holdsAll(): boolean {
    return this.id === "altar";
  }

  /** How far each of the five lamps has been lit, in the order they stand. */
  get each(): number[] {
    return this.lamps.map((lit, i) => lit * (ONE_ALTAR[i] === "jesus" ? this.flameHere : 1) * (ONE_ALTAR[i] === this.line.master ? this.voiced : 1));
  }

  private get flameHere(): number {
    if (still.matches) return this.flameGone.away ? 0 : 1;
    const moved = Math.min(1, (performance.now() - this.flameGone.since) / FLAME_LEAVES_MS);
    return this.flameGone.away ? 1 - moved : moved;
  }

  sendFlame(away: boolean): void {
    this.flameGone = { away, since: performance.now() };
    if (still.matches) this.playing?.refresh();
  }

  get isLit(): boolean {
    return this.litAt !== undefined;
  }

  /** Where the foot of its flame sits, measured from the top of its own section. */
  get flameFoot(): { x: number; y: number } {
    const lamp = this.lamp.getBoundingClientRect();
    const own = this.section.getBoundingClientRect();
    return { x: lamp.left + lamp.width / 2, y: lamp.bottom - lamp.height * 0.24 - own.top };
  }

  showToday(): void {
    const date = today();
    const before = this.isShown ? this.line : undefined;
    this.line = lineOfTheDay(this.lines, date) as Spoken;
    this.isShown = true;
    const { master, text, from, who, page } = this.line;
    if (this.holdsAll) find(this.section, "[data-who]").textContent = `Today, ${who}`;
    for (const icon of this.section.querySelectorAll<HTMLElement>("[data-icon]")) icon.toggleAttribute("data-today", icon.dataset["icon"] === master);
    if (this.line !== before) {
      const words = find(this.section, "[data-line]");
      words.textContent = asSpoken(this.line);
      words.dataset["size"] = sizeOf(text);
      this.showOthers(this.line, asSpoken(this.line));
    }
    const place = find<HTMLAnchorElement>(this.section, "[data-from]");
    place.textContent = from;
    if (page) place.href = page;
    else place.removeAttribute("href");
    this.showDeeds();
    const occasion = occasionOn(date);
    const note = find(this.section, "[data-occasion]");
    note.hidden = !(this.holdsAll ? occasion : occasion?.masters.includes(this.id));
    note.textContent = occasion?.name ?? "";
  }

  story(at: string): Told | undefined {
    return this.stories.find((story) => story.at === at);
  }

  say(words: string): void {
    const said = find(this.section, "[data-said]");
    const quieten = () => ["data-fresh", "data-low"].forEach((mark) => said.removeAttribute(mark));
    clearTimeout(this.quietens);
    quieten();
    said.textContent = words;
    if (!words) return;
    said.toggleAttribute("data-low", said.getBoundingClientRect().bottom > innerHeight);
    said.dataset["fresh"] = "";
    this.quietens = window.setTimeout(quieten, WORDS_STAY_MS);
  }

  /** Sets a lamp where the visitor let the flame go, or in a place of its own. */
  offer(where?: Point): void {
    offerings = setLamp(recall("lamps", offerings), this.id, Date.now(), where);
    keep("lamps", offerings);
    this.kindle();
    navigator.vibrate?.(12);
    if (still.matches) this.playing?.refresh();
  }

  /** A circle closes before the altar: every flame leaps, and petals fall. After the third, the eye opens. */
  honor(rounds: number): void {
    navigator.vibrate?.(8);
    if (this.holdsAll && rounds === ROUNDS) this.wokenAt = performance.now();
    if (still.matches) return;
    this.playing?.flare();
    const [across, pictures] = [this.section.getBoundingClientRect(), [...this.section.querySelectorAll(".picture")].map((one) => one.getBoundingClientRect())];
    const left = Math.min(...pictures.map((one) => one.left));
    const right = this.holdsAll ? Math.max(...pictures.map((one) => one.right)) : across.right;
    const top = Math.min(...pictures.map((one) => one.top));
    for (let i = 0; i < PETALS_A_ROUND; i += 1) {
      this.playing?.shed(left + (right - left) * Math.random(), top + (Math.random() - 0.7) * 0.2 * innerHeight, [0, 0.1 * Math.random()]);
    }
  }

  /** How far the carved eye over the altar of five has opened, 0 to 1. */
  get awake(): number {
    if (still.matches) return 0;
    const since = (performance.now() - this.wokenAt) / 1000;
    return smooth(since / WAKES_S) * (1 - smooth((since - AWAKE_S) / SLEEPS_S));
  }

  /** Whether the flame may stay where it was let go. */
  private receive({ x, y, away: far, rounds, heldInPlace }: LetGo): boolean | Stay {
    if (this.holdsAll && rounds >= ROUNDS) return this.bless();
    const away = far > this.lamp.offsetHeight * 0.7;
    const where = this.playing?.under(x, y);
    if (!heldInPlace && !rounds && (!away || !where)) {
      this.say("It’s back on its lamp. Carry it out a little farther, and let go.");
      return false;
    }
    this.offer(heldInPlace || !away ? undefined : where);
    this.say(BURNS);
    return true;
  }

  /** After the last round the flame comes to rest before them, for whoever is there to hold their hands to. */
  private bless(): Stay {
    const pictures = [...this.section.querySelectorAll(".picture")];
    const at = () => {
      const boxes = pictures.map((one) => one.getBoundingClientRect());
      const lowest = Math.max(...[...this.section.querySelectorAll(".lamp")].map((one) => one.getBoundingClientRect().bottom));
      return { x: (Math.min(...boxes.map(({ left }) => left)) + Math.max(...boxes.map(({ right }) => right))) / 2, y: lowest, size: this.lamp.offsetHeight * 1.05 };
    };
    const stay = holdHandsTo(at, (words) => this.say(words), () => {
      this.offer();
      this.say(BURNS);
    });
    return { ...stay, step: (flame, seconds) => stay.step(flame, seconds) || !this.isInView };
  }

  private get isInView(): boolean {
    const { top, bottom } = this.section.getBoundingClientRect();
    return bottom > innerHeight * 0.4 && top < innerHeight * 0.6;
  }

  get watching(): Parameters<Carrying["from"]>[2] {
    return {
      isLit: () => (this.isLit || (still.matches && !this.waits)) && !this.lighting,
      take: () => {
        this.kindle();
        this.say(this.holdsAll ? "Circle the light before them, three times around, and let go." : "Think of someone. Carry the flame where you want it, and let go.");
      },
      round: (rounds) => this.honor(rounds),
      letGo: (at) => this.receive(at),
      tapped: () => this.say(this.holdsAll ? "Hold the flame, then circle it before them." : "Hold the flame, then carry it out."),
    };
  }

  /** Offers the light by itself: up from its lamp, three times around before all five, and down onto the altar. */
  offerTheLight(): void {
    if (still.matches) {
      this.offer();
      this.say(BURNS);
      return;
    }
    const before = this.section.getBoundingClientRect().top;
    const pictures = [...this.section.querySelectorAll(".picture")].map((one) => one.getBoundingClientRect());
    const box = {
      left: Math.min(...pictures.map((one) => one.left)),
      right: Math.max(...pictures.map((one) => one.right)),
      top: Math.min(...pictures.map((one) => one.top)),
      bottom: Math.max(...pictures.map((one) => one.bottom)),
    };
    const middle = { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    const reach = { x: (box.right - box.left) * 0.36, y: (box.bottom - box.top) * 0.36 };
    const from = this.lamp.getBoundingClientRect();
    const home = { x: from.left + from.width / 2, y: from.bottom - from.height * 0.24 };
    const seconds = TO_THE_ALTAR_S + ONE_ROUND_S * (ROUNDS + 0.06);
    let arrived = false;
    this.section.scrollIntoView({ behavior: "smooth" });
    carrying.perform(this.id, this.lamp, this.watching, seconds, (along) => {
      const passed = along * seconds;
      const rising = smooth(passed / TO_THE_ALTAR_S);
      const turn = (Math.max(0, passed - TO_THE_ALTAR_S * 0.6) / ONE_ROUND_S) * 2 * Math.PI;
      const circle = { x: middle.x - reach.x * Math.sin(turn), y: middle.y + reach.y * Math.cos(turn) };
      const { top } = this.section.getBoundingClientRect();
      arrived ||= this.isInView;
      if (arrived && !this.isInView) {
        this.say("");
        return undefined;
      }
      return { x: home.x + (circle.x - home.x) * rising, y: home.y + (circle.y - home.y) * rising + top - before };
    });
  }
}

const isTended = () => query.has("lit") || recall("tended", "") === altarDay(new Date());
let tended = isTended();
const altars = [...document.querySelectorAll<HTMLElement>("[data-altar]")].map((section) => new Altar(section));
const five = altars.find(({ holdsAll }) => holdsAll);
/** How far the room has dimmed around a flame lifted before the five, 0 to 1. It dims less while the flame rests before them. */
let arati = 0;
const RESTING = 0.42;
/** A still page has no frames for the light to come back in, so its room doesn't dim. */
const dimming = () => (still.matches ? 0 : smooth(arati));

/** The flame being carried from a guru's lamp to a disciple's that isn't lit yet. */
function carried(): { x: number; y: number; strength: number } | undefined {
  if (still.matches) return undefined;
  for (const [i, to] of altars.entries()) {
    const from = altars[i - 1];
    if (!from || !to.guru) continue;
    const progress = passage(scrollY, from.section.offsetTop, to.section.offsetTop, furthest());
    if (progress <= 0) continue;
    const flame = carriedFlame(progress);
    if (flame.arrives) to.kindle();
    if (to.isLit && !flame.arrives) continue;
    if (progress >= 1 || flame.strength <= 0) continue;
    const a = from.flameFoot;
    const b = to.flameFoot;
    return {
      x: a.x + (b.x - a.x) * flame.along,
      y: a.y + (b.y - a.y) * flame.along - 0.07 * innerHeight * Math.sin(Math.PI * flame.along),
      strength: flame.strength,
    };
  }
  return undefined;
}

/** How long the visitor has been still, in seconds. */
let movedAt = performance.now();
for (const kind of ["pointermove", "pointerdown", "scroll", "keydown", "wheel", "touchmove"]) {
  addEventListener(kind, () => (movedAt = performance.now()), { passive: true });
}
/** For looking without waiting: `?still` in the address. */
const alwaysStill = query.has("still");
const stillFor = () => {
  if (alwaysStill) return Infinity;
  return carrying.flame ? 0 : (performance.now() - movedAt) / 1000;
};

/** Something that forms only while the visitor is still, such as the light in the dark glass. */
function inStillness(how: ConstructorParameters<typeof Shy>[0]): () => number {
  const light = new Shy(how);
  let drawnAt = performance.now();
  return () => {
    if (still.matches) return 1;
    const now = performance.now();
    light.step(stillFor(), Math.min(0.1, (now - drawnAt) / 1000));
    drawnAt = now;
    return smooth(light.here);
  };
}

let starOpen = 0;
let starSeenAt = performance.now();
const star = () => {
  const now = performance.now();
  starOpen = Math.max(starInStillness(stillFor()), starOpen - (now - starSeenAt) / 1000 / STAR_CLOSES_S);
  starSeenAt = now;
  return smooth(starOpen);
};
for (const altar of altars) {
  altar.showToday();
  const scene = SCENES[altar.id];
  if (!scene) continue;
  const icons = [...altar.section.querySelectorAll<HTMLElement>("[data-icon]")].map((icon) => ({
    picture: find(icon, ".picture"),
    lamp: find(icon, ".lamp"),
  }));
  const spots = new Map(
    [...altar.section.querySelectorAll<HTMLElement>(".spot")].map((spot) => [spot.dataset["story"]!, spot]),
  );
  altar.playing = play(
    scene,
    {
      section: altar.section,
      canvas: find(altar.section, "canvas"),
      picture: icons[ONE_ALTAR.indexOf("jesus")]?.picture ?? find(altar.section, ".picture"),
      lamp: altar.lamp,
      words: find(altar.section, ".words"),
      spots,
      ...(icons.length ? { icons } : {}),
    },
    {
      hour: () => hour(),
      lit: () => altar.lit,
      carried,
      beat: altar.guru ? 1 + altars.indexOf(altar) : 1,
      month: () => today().getMonth() + 1,
      still: stillFor,
      feast: () => occasionOn(today())?.masters.includes(altar.id) ?? false,
      offered: () => lampsAt(offerings, altar.id, Date.now()),
      held: () => (carrying.altar === altar.id ? carrying.flame : undefined),
      awake: () => altar.awake,
      ...(altar.holdsAll ? { open: () => (still.matches ? 0 : star()) } : {}),
      each: () => altar.each,
      ...(altar.holdsAll && {
        incense: () => incense && { ...incense.place, ...incense.standing() },
        risen,
      }),
      arati: dimming,
      waiting: () => (altar.waits ? 1 : 0),
      today: () => ONE_ALTAR.indexOf(altar.line.master),
      ...(altar.id === "within" ? { glass: inStillness(LIGHT) } : {}),
    },
  );
}

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * Building an altar holds the graphics card for a moment, and any flame already burning would stop with it. So the
 * altar in view and the one after it are built in the dark, then the lamps are lit, and the others are built one at
 * a time when all five are burning.
 */
async function openTheAltars(): Promise<void> {
  const inView = Math.max(0, altars.findIndex(({ section }) => section.getBoundingClientRect().bottom > innerHeight / 2));
  const [first, second, ...others] = [...altars.slice(inView), ...altars.slice(0, inView).reverse()];
  await first?.playing?.warm();
  await Promise.race([second?.playing?.warm(), pause(WAITS_MS)]);
  opened = true;
  altars.filter(({ guru }) => !guru).forEach((altar) => altar.kindle());
  if (five?.waits) five.say(WAITING);
  notice();
  await pause(still.matches ? 0 : KINDLING_ALL_S * 1000);
  for (const altar of others) {
    await altar.playing?.warm();
    await pause(BETWEEN_SCENES_MS);
  }
  carrying.warm();
}

/** The light that rises when the incense is out. A still page has no frames for it to rise in, so there it is up, and then down. */
function risen(): number {
  const light = lightAfter(incense?.outFor ?? -1);
  return still.matches ? Math.ceil(light) : light;
}
/** Nobody would see the light rise on a screen that has gone dark. */
let warned = false;
const untilItIsOut = new StaysAwake(document, navigator.wakeLock, (on) => {
  if (on || warned) return;
  warned = true;
  five?.say("This browser may let the screen go dark, and then the light can’t be seen. A phone that is charging stays on longer.");
});

/* The incense keeps the time of a sitting. */
const incense = five && new Incense(find(five.section, "[data-incense]"), five.section, {
  fire: () => {
    if (five.waits) five.lightTheLamps();
    return five.isLit && !five.lighting;
  },
  say: (words) => five.say(words),
  changed: () => still.matches && refreshAll(),
});
/** When it goes out, the altar comes up out of the dim it settled into, as it does at a touch. */
let [burning, awake, drawnAs] = [false, false, ""];
if (incense) {
  setInterval(() => {
    const { burns, height } = incense.standing();
    if (burning && !burns) {
      movedAt = performance.now();
      incense.describe();
    }
    burning = burns;
    const needed = burns || risen() > 0;
    if (needed !== awake) void (needed ? untilItIsOut.keep() : untilItIsOut.letGo());
    awake = needed;
    /* A still page is drawn again as the stick grows shorter. */
    const as = `${Math.ceil(height * 60)} ${burns} ${risen()}`;
    if (still.matches && as !== drawnAs) refreshAll();
    drawnAs = as;
  }, 1000);
  const { section } = five;
  find(section, "[data-light-stick]").addEventListener("click", () => incense.touch());
  find(section, "[data-longer]").addEventListener("click", () => incense.lengthen(1));
  find(section, "[data-shorter]").addEventListener("click", () => incense.lengthen(-1));
}

/* The flowers are fresh each day. They dim with the light, warm by their lamp, and swing in the air. */
const garlands = [...document.querySelectorAll<HTMLCanvasElement>(".garland")].map((canvas, i) => {
  const altar = altars.find(({ section }) => section.contains(canvas))!;
  const place = canvas.closest<HTMLElement>("[data-icon]")?.dataset["icon"];
  const nth = place ? ONE_ALTAR.indexOf(place) : 0;
  const light = () => {
    const { day, lamps } = lightAt(hour());
    const lit = place ? altar.each[nth]! : altar.lit;
    const { flame } = carrying;
    const box = flame && canvas.getBoundingClientRect();
    const byHand = box ? Math.exp(-Math.hypot(flame.x - box.left - box.width / 2, flame.y - box.top - box.height / 2) / (0.22 * innerHeight)) : 0;
    return { day: place ? day * (1 - 0.55 * dimming()) : day, lamp: Math.min(1.5, lit * (0.25 + 0.75 * lamps) * Math.min(1.3, altar.playing?.flame(nth).height ?? 1) + byHand * 0.7) };
  };
  const garland = new Garland(canvas, canvas.dataset["flower"]!, dayNumber(today()) * 31 + i, light, (...petal) => altar.playing?.shed(...petal));
  const one = { garland, seen: false };
  new IntersectionObserver(([entry]) => (one.seen = entry?.isIntersecting ?? false)).observe(canvas);
  new ResizeObserver(() => garland.hang(room.high)).observe(canvas);
  return one;
});

/* One flower a day, for whoever they like. */
let gift = recall<Gift | undefined>("gift", undefined);
const flower = five && bringAFlower(five, find<HTMLButtonElement>(five.section, "[data-gift]"));
function bringAFlower(altar: Altar, button: HTMLButtonElement): DayFlower {
  const nameOf = (id: string) => find(altar.section, `[data-icon="${id}"] a span`).textContent;
  const day = () => dayNumber(new Date(altarDay(new Date())));
  const before = () => giftNow(gift, new Date())?.before;
  return new DayFlower(button, altar.section, {
    day,
    before,
    bring(to) {
      gift = { day: altarDay(new Date()), before: to };
      keep("gift", gift);
      navigator.vibrate?.(8);
      altar.say(`Laid before ${nameOf(to)}. It stays until morning.`);
    },
    first: () => altar.line.master,
    name() {
      const laid = before();
      const next = laid ? ONE_ALTAR[(ONE_ALTAR.indexOf(laid) + 1) % ONE_ALTAR.length]! : altar.line.master;
      const kind = KINDS[day() % KINDS.length]!.name;
      return laid ? `Today’s flower, a ${kind}, lies before ${nameOf(laid)}. Move it to ${nameOf(next)}` : `Today’s flower, a ${kind}. Lay it before ${nameOf(next)}`;
    },
    fallen: () => fallen(hourOfTheClock()),
    light(laid) {
      const { day: bright, lamps } = lightAt(hour());
      const lit = laid ? altar.each[ONE_ALTAR.indexOf(laid)]! : altar.lit * 0.8;
      return { day: bright * (1 - 0.55 * dimming()), lamp: lit * (0.25 + 0.75 * lamps) };
    },
    shed: (x, y) => altar.playing?.shed(x, y, [0, 0.03]),
  });
}

const hush = inStillness(HUSH);
let swungAt = performance.now();
const swing = (now: number) => {
  requestAnimationFrame(swing);
  if (!room.isDue(now, swungAt)) return;
  const seconds = Math.min(0.05, (now - swungAt) / 1000);
  swungAt = now;
  if (still.matches) return;
  room.calm = hush();
  room.breathe(now);
  for (const { garland, seen } of garlands) if (seen) garland.swing(room.high, (left, top) => room.from(left, top), seconds);
  flower?.draw();
};
requestAnimationFrame(swing);

/** A still page has no frames of its own, so its flowers are hung again whenever something changes. */
const hangStill = () => {
  garlands.forEach(({ garland }) => garland.hang(room.high));
  flower?.draw();
};
still.addEventListener("change", hangStill);
const refreshAll = () => {
  if (still.matches) hangStill();
  altars.forEach((altar) => altar.playing?.refresh());
};
let altarsDay = altarDay(new Date());
const showToday = () => {
  altars.forEach((altar) => altar.showToday());
  const isNewDay = altarsDay !== altarDay(new Date());
  altarsDay = altarDay(new Date());
  if (tended && isNewDay && !isTended()) {
    tended = false;
    five?.burnOut();
  } else if (!tended && isTended()) {
    /* They were lit on another page. */
    tended = true;
    five?.kindle();
    five?.nameOffering();
    five?.say("");
    notice();
  }
  incense?.describe();
  gift = recall("gift", gift);
  flower?.settle();
  if (still.matches) hangStill();
};
setInterval(showToday, 60_000);
document.addEventListener("visibilitychange", showToday);
addEventListener("altar:hour", (event) => {
  const chosen = (event as CustomEvent<number>).detail;
  hour = () => chosen;
  refreshAll();
});

/* Stories. */
const dialog = find<HTMLDialogElement>(document, "[data-dialog]");
for (const altar of altars) {
  for (const button of altar.section.querySelectorAll<HTMLElement>("[data-story]")) {
    button.addEventListener("click", () => {
      const story = altar.story(button.dataset["story"]!);
      if (!story) return;
      find(dialog, "[data-title]").textContent = story.title;
      find(dialog, "[data-text]").textContent = story.text;
      find(dialog, "[data-sure]").textContent = story.sure;
      find(dialog, "[data-source]").textContent = story.source;
      dialog.showModal();
    });
  }
}
dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());

/* Setting a lamp: carry the flame out and let go, or use the button. */
for (const altar of altars) {
  find(altar.section, "[data-offer]").addEventListener("click", () => {
    if (altar.waits) return altar.lightTheLamps();
    if (altar.lighting) return;
    if (altar.holdsAll) return altar.offerTheLight();
    altar.offer();
    altar.say(`${BURNS} You can also carry the flame there yourself.`);
  });
  for (const lamp of altar.section.querySelectorAll<HTMLElement>("[data-lamp]")) carrying.from(altar.id, lamp, altar.watching);
}

/* While the lamps wait, a touch anywhere on the altar lights them. */
five?.nameOffering();
five?.section.addEventListener("click", ({ target }) => {
  if (five.waits && !(target as Element).closest("a, button, .deeds")) five.lightTheLamps();
});

/* The flame in the hand lights the pictures it passes. In arati the room dims, and it is nearly all the light there is. */
const pictures = [...document.querySelectorAll<HTMLElement>(".picture")];
const ofTheFive = ONE_ALTAR.map((id) => five?.section.querySelector<HTMLElement>(`[data-icon="${id}"] .picture`));
let lighting = false;
let dimmedAt = performance.now();
const lightPictures = (now: number) => {
  const { flame } = carrying;
  const seconds = Math.min(0.1, Math.max(0, now - dimmedAt) / 1000);
  dimmedAt = now;
  const dimmed = !flame || carrying.altar !== "altar" || five?.lighting ? 0 : "blessing" in document.documentElement.dataset ? RESTING : 1;
  arati = arati < dimmed ? Math.min(dimmed, arati + seconds / DIMS_S) : Math.max(dimmed, arati - seconds / COMES_BACK_S);
  const bright = lightAt(hour()).day;
  five?.lamps.forEach((lit, i) => {
    const dim = Math.max(IN_ARATI * dimming(), UNLIT * (1 - lit) * (1 - 0.6 * bright)).toFixed(2);
    const picture = ofTheFive[i];
    if (picture && picture.style.getPropertyValue("--dim") !== dim) picture.style.setProperty("--dim", dim);
  });
  if (flame || lighting) {
    for (const picture of pictures) {
      const box = picture.getBoundingClientRect();
      const [x, y] = flame ? [flame.x - box.left, flame.y - flame.size * 0.5 - box.top] : [0, 0];
      const beyond = Math.hypot(Math.max(0, -x, x - box.width), Math.max(0, -y, y - box.height));
      picture.style.setProperty("--hand", flame ? Math.exp(-beyond / (0.13 * innerHeight)).toFixed(3) : "0");
      picture.style.setProperty("--hand-x", `${Math.round(x)}px`);
      picture.style.setProperty("--hand-y", `${Math.round(y)}px`);
    }
  }
  lighting = flame !== undefined;
  requestAnimationFrame(lightPictures);
};
requestAnimationFrame(lightPictures);

/* One minute: the flame goes up into the dark, becomes the light, and comes home. */
let rising: number | undefined;
let comeBack = (_finished: boolean) => {};
const rise = (finished: boolean) => {
  if (rising === undefined) return;
  clearTimeout(rising);
  rising = undefined;
  comeBack(finished);
  delete document.documentElement.dataset["sitting"];
};
for (const altar of altars) {
  find(altar.section, "[data-minute]").addEventListener("click", (event) => {
    event.stopPropagation();
    if (rising !== undefined) return;
    altar.tend();
    altar.kindle();
    if (still.matches) refreshAll();
    altar.section.scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
    document.documentElement.dataset["sitting"] = "";
    const { x, y: down } = altar.flameFoot;
    const top = altar.section.offsetTop;
    const y = down + top - Math.min(top, furthest());
    const size = altar.lamp.getBoundingClientRect().height * 0.72;
    const light = innerLight({ x, y, size, beat: altar.guru ? 1 + altars.indexOf(altar) : 1 }, still.matches);
    altar.sendFlame(true);
    comeBack = (finished) => {
      light.stop(!finished);
      altar.sendFlame(false);
    };
    rising = window.setTimeout(() => rise(true), SITTING_S * 1000);
  });
}
addEventListener("click", () => rise(false));
addEventListener("keydown", (event) => event.key === "Escape" && rise(false));

/* The small lamps that show where you are. */
const marks = new Map(
  [...document.querySelectorAll<HTMLAnchorElement>(".altars a")].map((link) => [link.hash.slice(1), link]),
);
/** The altar last scrolled to. Turning a phone moves the page under the visitor for a moment, and that isn't their doing. */
let inFront = altars[0]!;
let width = innerWidth;
let turning: number | undefined;
const TURNING_MS = 600;
const notice = () => {
  const middle = scrollY + innerHeight / 2;
  const here = altars.findLast((altar) => altar.section.offsetTop <= middle) ?? altars[0];
  if (innerWidth !== width) {
    width = innerWidth;
    clearTimeout(turning);
    turning = window.setTimeout(() => {
      turning = undefined;
      notice();
    }, TURNING_MS);
  }
  if (turning === undefined) inFront = here!;
  altars.slice(0, altars.indexOf(here!)).forEach((altar) => altar.kindle());
  if (scrollY + 2 >= Math.min(here!.section.offsetTop, furthest())) here!.kindle();
  for (const altar of altars) {
    const mark = marks.get(altar.id);
    mark?.toggleAttribute("data-lit", altar.isLit || still.matches);
    if (altar === here) mark?.setAttribute("aria-current", "true");
    else mark?.removeAttribute("aria-current");
  }
};
addEventListener("scroll", notice, { passive: true });
addEventListener("resize", notice);
notice();
letItStand({ here: () => inFront.section, still: stillFor, hour: () => hour() });
void openTheAltars();
