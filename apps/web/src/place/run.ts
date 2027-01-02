import { altarDay, BEGINS_AT_HOUR, breakAt, clausesOf, type Copied, dayName, fallen, type FlowerDay, flowerOf, FOUND, type Gift, giftNow, hourOfDay, Inviting, inWords, isCopyDue, KEEPSAKES, lightAfter, ONE_ALTAR, opened, PLACES, Plate, PRASAD, type PrasadName, QUIET, Shy, SITTING_S, starInStillness, STICK, STILL_TURNS_S, type SungLine, Tilting, whiteFlower, wonder, wonderLasts } from "@yogananda/core";
import { StaysAwake } from "../altar/awake.ts";
import { Carrying } from "../altar/carry.ts";
import { DayFlower } from "../altar/gift.ts";
import { innerLight } from "../altar/inner.ts";
import { readyTheFlame } from "../altar/held.ts";
import { keep, KEPT_UNDER, recall } from "../altar/keep.ts";
import { letItStand, standsByItself } from "../altar/stand.ts";
import { incenseHere } from "../altar/incense.ts";
import { newKey } from "../altar/new-key.ts";
import { NEAR, PRAYER } from "../altar/near.ts";
import { pressedDay, pressedFlower } from "../altar/pressed.ts";
import { takesInHand } from "../altar/stick.ts";
import { Chanting } from "../chants/chanting.ts";
import { ChantSheet } from "../chants/sheet.ts";
import { rename } from "../icons/names.ts";
import type { Spoken } from "../line/spoken.ts";
import { LockScreen } from "../line/lock-screen.ts";
import { voice } from "../line/voice.ts";
import type { Passing } from "../passing/passing.ts";
import { phoneHere } from "../phone/phone.ts";
import { planAhead } from "../phone/plan-ahead.ts";
import { room } from "../scenes/room.ts";
import { Bells } from "../sound/bells.ts";
import { makePlace } from "../world/places.ts";
import { askTogether } from "../together/ask.ts";
import { Company } from "../together/company.ts";
import { regain } from "../world/regain.ts";
import { Stage } from "../world/stage.ts";
import { StandOfFive } from "../world/stand-five.ts";
import type { Bloom, FlowerNow, StickNow, Telling } from "../world/telling.ts";
import { Altar } from "./altar.ts";
import { DailyBell } from "./daily-bell.ts";
import { askedColor, chooseHour, find, hour, hourOfTheDay, less, smooth, today } from "./clock.ts";
import { SAINTS_AND_SAGES, TOLD_THERE } from "../about/elsewhere.ts";
import { FINGER, placeGlints } from "./glints.ts";
import { Journey } from "./journey.ts";
import { keepLook } from "./keep-look.ts";
import { Reading } from "./letter.ts";
import { layNames } from "./names.ts";
import { Near } from "./near.ts";
import { Prayer } from "./prayer.ts";
import { Quiet } from "./quiet.ts";
import { moved, stillness } from "./stillness.ts";

/** How quickly the room dims around a flame that is lifted before the five, and how slowly it comes back, in seconds. */
const [DIMS_S, COMES_BACK_S] = [0.9, 2.2];
const RESTING = 0.42;
/** How much brighter the lamps burn where a chant is strongest. */
const CHANT_BRIGHTENS = 0.3;
/** On the last altar, how long to be still before the light starts to form, and how long it takes. */
const LIGHT = { waits: 5, comes: 11, goes: 1.4 };
/** The air settles around someone who sits still, and stirs again when they do. */
const HUSH = { waits: 4, comes: 14, goes: 1.5 };
/** A movement closes the star over the altar of five in this many seconds, whatever its own slow rhythm. */
const STAR_CLOSES_S = 2.5;
/** How quickly a thing warms to a hand, and cools. */
const [WARMS_S, COOLS_S] = [0.18, 0.7];
/** How tall a whole stick of incense stands, in heights of the place that the page keeps for it. */
const WHOLE_STICK = 1.16;
/** The bells are brought along once everything else is here. */
const BRINGS_BELLS_MS = 5000;
/** How much light is in the heart of the flower: while it holds what somebody gave it, and when a hand or the view is near. */
const HEART = { holds: 0.6, near: 0.16 };
const BESIDE = { left: 0.24, up: 0.06, lifted: 0.12 };
/** How far the altar goes inward while somebody has the flower before them. */
const PRAYS_IN = 0.62;
/** And how far the lamps go down before its own light. */
const LAMPS_BOW = 0.96;
/** The flower of the day takes this long from a bud to full bloom, if all that opens it happens at once. */
const OPENS_S = 16;
/** The other places are made ready one at a time, once the first has come up. */
const [REST_AFTER_FIRST_MS, BETWEEN_PLACES_MS] = [1800, 350];

const root = document.documentElement;
let canvas = find<HTMLCanvasElement>(document, "[data-world]");
const lines = JSON.parse(find(document, "script[data-lines]").textContent) as Spoken[];
const sections = [...document.querySelectorAll<HTMLElement>("[data-place]")];
const carrying = new Carrying(() => less.matches);
let stage: Stage | undefined;

const refresh = () => less.matches && drawStill();
const worldOf = (altar: Altar) => stage?.world(altar.id);
const altars = new Map(
  sections.map((section) => {
    const { id } = section;
    const altar: Altar = new Altar(section, lines.filter(({ master }) => id === "altar" || id === "within" || master === id), {
      flare: () => worldOf(altar)?.stand.flare(),
      shed: (at, pace) => worldOf(altar)?.shed(at, pace),
      landing: (x, y) => worldOf(altar)?.landing(x, y),
      refresh,
    }, carrying);
    return [id, altar] as const;
  }),
);
const five = altars.get("altar");
altars.forEach((altar) => altar.showToday());

const still = () => (carrying.flame ? 0 : stillness());

/** Something that forms only while the visitor is still, such as the light in the dark glass. */
function inStillness(how: ConstructorParameters<typeof Shy>[0]): () => number {
  const light = new Shy(how);
  let drawnAt = performance.now();
  return () => {
    if (less.matches) return 1;
    const now = performance.now();
    light.step(still(), Math.min(0.1, (now - drawnAt) / 1000));
    drawnAt = now;
    return smooth(light.here);
  };
}
const [glass, hush] = [inStillness(LIGHT), inStillness(HUSH)];

let [starOpen, starSeenAt] = [0, performance.now()];
const star = () => {
  const now = performance.now();
  starOpen = Math.max(starInStillness(still()), starOpen - (now - starSeenAt) / 1000 / STAR_CLOSES_S);
  starSeenAt = now;
  return smooth(starOpen);
};
/** The last of it comes only while the star is open, so that one can watch the flames gather, and then a breath of air sets them free. */
const calm = (): number => Math.max(QUIET * hush(), star());

/** The room dims around a flame lifted before the five. A still page has no frames for the light to come back in, so it doesn't. */
let arati = 0;
const dimming = () => (less.matches ? 0 : smooth(arati));

/* What lies on the altar. One thing stirs now and then, and each warms to a hand. */
const phone = phoneHere();
const THINGS = ["letter", "book", "mala", "conch", "bowl", "mirror", "chest", "tanpura", "incense", ...(phone ? ["bell"] : [])];
const inviting = new Inviting(THINGS, recall<string[]>("found", []));
const found = (thing: string) => {
  inviting.find(thing);
  const known = recall<string[]>("found", []);
  if (!known.includes(thing)) keep("found", [...known, thing]);
};
const nears = new Map<string, { to: number; now: number }>();
for (const thing of document.querySelectorAll<HTMLElement>("[data-thing]")) {
  const near = { to: 0, now: 0 };
  const key = `${thing.closest("[data-place]")!.id} ${thing.dataset["thing"]}`;
  nears.set(key, near);
  for (const kind of ["pointerenter", "focus"]) thing.addEventListener(kind, () => (near.to = 1));
  for (const kind of ["pointerleave", "blur", "pointercancel"]) thing.addEventListener(kind, () => (near.to = 0));
  thing.addEventListener("click", () => found(thing.dataset["thing"]!));
}

/* What lies on a master's altar out of his own story. A touch wakes it for a while. */
const touchedAt = new Map<string, number>();
const sinceTouched = (id: string) => (touchedAt.has(id) ? (performance.now() - touchedAt.get(id)!) / 1000 : undefined);
const wonderOf = (id: string) => wonder(sinceTouched(id), less.matches);
/** A second touch doesn't begin it again halfway. */
const wake = (id: string, hasAfter = false) => {
  if ((sinceTouched(id) ?? Infinity) < wonderLasts(hasAfter)) return;
  touchedAt.set(id, performance.now());
  if (less.matches) for (const turn of STILL_TURNS_S) setTimeout(refresh, turn * 1000 + 50);
  navigator.vibrate?.(8);
  refresh();
};
for (const thing of document.querySelectorAll<HTMLElement>("[data-thing=keepsake]")) {
  const { id } = thing.closest("[data-place]")!;
  thing.addEventListener("click", () => {
    const { says, hasAfter = false } = KEEPSAKES[id]!;
    altars.get(id)!.say(says);
    wake(id, hasAfter);
  });
}

/* What has come back from sitting says a few words when it is found, and stirs. Touched once more meanwhile, it leads to the sitting that brought it. */
const AGAIN_S = 0.6;
const blessings = new Map([...(five?.section.querySelectorAll<HTMLElement>("[data-prasad]") ?? [])].map((thing) => [thing.dataset["thing"] as PrasadName, thing]));
blessings.forEach((thing, name) =>
  thing.addEventListener("click", () => {
    const since = sinceTouched(name) ?? Infinity;
    const brought = sitting.prasad.lies[name]?.at(-1);
    if (brought !== undefined && since > AGAIN_S && since < wonderLasts(false)) return Object.assign(document.createElement("a"), { href: `/sky/#at=${brought}` }).click();
    five!.say(PRASAD[name].says);
    wake(name);
  }),
);
const laidAt = new Map<PrasadName, string>();
/** Lays a place to touch over each of them, wherever it lies now. */
const layBlessings = () => {
  const stand = five && worldOf(five)?.stand;
  /* Without the graphics card there is nothing to touch. */
  const seen = stand instanceof StandOfFive ? stand.prasad() : new Map<PrasadName, { x: number; y: number }>();
  blessings.forEach((thing, name) => {
    const at = seen.get(name);
    const laid = at ? `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)` : "";
    if (laidAt.get(name) === laid) return;
    laidAt.set(name, laid);
    thing.hidden = !at;
    thing.style.transform = laid;
  });
};

/* The chest stands a little open while there is much in it that no copy has. */
const chest = five?.section.querySelector<HTMLElement>("[data-thing=chest]");
const isChestFull = isCopyDue({ saves: recall("saves", []), saints: recall("saints", []), sats: recall("sats", []) }, recall<Copied | undefined>("copied", undefined), Date.now());
const AJAR = 0.24;
if (isChestFull) chest?.setAttribute("aria-label", "What you saved. Keep a copy of it");

const book = document.querySelector<HTMLElement>("[data-thing=book]");
if (book && recall("place", undefined)) book.dataset["stopped"] = pressedFlower()?.name ?? "";

/* The letter leans on whoever speaks today. */
const letters = new Map(sections.map((section) => [section.id, section.querySelector<HTMLElement>("[data-thing=letter]")]));
const readOn = (altar: Altar) => `${altarDay(today())} ${altar.line.day}`;
let readLetters = recall<string[]>("read-letters", []);
let outFrom: string | undefined;
const reading = new Reading(lines[0]!, (isOut) => {
  outFrom = isOut ? journey.here : undefined;
  refresh();
});
const ownDay = document.querySelector("[data-day]")?.getAttribute("data-day");
const headingOf = ({ line }: Altar) => (ownDay ? `${line.who}, ${dayName(ownDay)}` : `Today, ${line.who}`);
const openLetter = (altar: Altar, from = letters.get(altar.id) ?? undefined) => {
  readLetters = [...readLetters.filter((one) => one.startsWith(altarDay(today()))), readOn(altar)];
  keep("read-letters", readLetters);
  reading.open(altar.line, headingOf(altar), altar.occasion?.name ?? "", from);
};
const placeLetter = () => {
  const letter = letters.get("altar");
  const icon = five?.section.querySelector(`[data-icon="${five.line.master}"]`);
  if (letter && icon && letter.parentElement !== icon) {
    icon.append(letter);
    stage?.remeasure();
  }
};
placeLetter();
letters.forEach((letter, id) => letter?.addEventListener("click", () => openLetter(altars.get(id)!)));

/* The conch reads the day's line aloud. */
let conchSays = "";
document.querySelector("[data-thing=conch]")?.addEventListener("click", async () => {
  const address = five?.line.voice;
  if (!five || !address) return five?.say("Today’s line hasn’t been recorded yet.");
  if (voice.saying === address) return voice.hush();
  conchSays = address;
  five.say("");
  if (!(await voice.say(address))) five.say("The recording didn’t load. Check your connection and try again.");
});

/* The tanpura opens the chants. One that is chosen is sung at the altar, and the altar goes inward with it. */
const tanpura = document.querySelector<HTMLElement>("[data-thing=tanpura]");
const chanting = five && tanpura ? chantsAt(five, tanpura) : undefined;
const made = (kind: string, inside: (Node | string)[]): HTMLElement => {
  const one = document.createElement(kind);
  one.append(...inside);
  return one;
};
const spaced = (all: HTMLElement[]): (Node | string)[] => all.flatMap((one, i) => (i ? [" ", one] : [one]));
function chantsAt(altar: Altar, thing: HTMLElement): Chanting {
  const [words, stopIt] = [find(altar.section, "[data-sung]"), find<HTMLButtonElement>(document, "[data-stop-chant]")];
  const screen = new StaysAwake(document, navigator.wakeLock, () => undefined);
  const lockScreen = new LockScreen();
  let line: SungLine | undefined;
  const failed = (what: "chant" | "bell"): void =>
    altar.say(what === "bell" ? "The silence is over. The bell didn’t load." : "The chant didn’t load. Check your connection and try again.");
  const chant = new Chanting(voice, {
    failed,
    sung(now, sung) {
      if (now && now !== line) words.replaceChildren(...spaced(clausesOf(now).map((clause) => made("span", spaced(clause.map((word) => made("b", [word])))))));
      line = now;
      words.toggleAttribute("data-shown", now !== undefined);
      if (now) words.querySelectorAll("b").forEach((word, i) => word.toggleAttribute("data-sung-now", i < sung));
    },
    changed(stage) {
      if (stage) root.dataset["chanting"] = stage;
      else delete root.dataset["chanting"];
      stopIt.hidden = stage === undefined;
      const name = stage ? "Stop the chant" : "Chants";
      rename(thing, name);
      find(thing, "[data-tanpura-name]").textContent = name;
      void (stage ? screen.keep() : screen.letGo());
      tellLockScreen();
      refresh();
    },
  });
  const follow = () => {
    chant.step();
    if (chant.stage) requestAnimationFrame(follow);
  };
  /** The silence after a chant belongs to it, and the bell that ends that. */
  function tellLockScreen(): void {
    if (chant.stage) lockScreen.now({ isHeard: voice.saying !== undefined || chant.stage === "silence", at: voice.time, long: voice.long, speed: 1 });
    else if (!chant.isRinging) lockScreen.end();
  }
  voice.onChange(tellLockScreen);
  const sheet = new ChantSheet((id, title, minutes) => {
    if (altar.waits) altar.lightTheLamps();
    altar.say("");
    void chant.begin(id, minutes).then((sounds) => {
      if (!sounds) return failed("chant");
      follow();
      lockScreen.show({ title, from: "The altar" }, { play: () => chant.goOn(), pause: () => voice.hush() });
      tellLockScreen();
    });
  });
  thing.addEventListener("click", () => (chant.stage ? chant.stop() : sheet.open()));
  stopIt.addEventListener("click", () => chant.stop());
  addEventListener("keydown", (event) => event.key === "Escape" && !document.querySelector("dialog[open]") && chant.stop());
  return chant;
}

/* Incense. It keeps the time of a sitting, which happens here. From near, its length and its bells are set. When it is out, the light on the altar rises. */
const sitting = incenseHere();
const bells = new Bells(new Audio(), undefined, new Audio(), phone);
const stickAt = five && find<HTMLElement>(five.section, "[data-incense]");
const nearSign = five && find<HTMLElement>(five.section, "[data-come-near]");
const dailyBell = phone && new DailyBell(altars.values(), phone, { ring: () => void bells.hear("clear"), refresh });
/** Whether the altar is seen from near. */
const isNear = (): boolean => (near?.isHere ?? false) || (prayer?.isHere ?? false);
const capital = (words: string) => words[0]!.toUpperCase() + words.slice(1);
const light = (by?: string) => {
  if (!five) return;
  if (five.waits && !by) five.lightTheLamps();
  sitting.light(by);
  bells.begin(sitting.setting, sitting.lit!);
  if (!less.matches) navigator.vibrate?.(8);
};
/** Whoever else sits now, if somebody has lit the small lamp beside the incense. */
const company = new Company({ recall, keep, now: Date.now, newKey, ask: askTogether });
const keepCompany = (seconds: number): void => company.step(sitting.burns ? { at: sitting.lit!.at, left: sitting.left } : undefined, seconds);
const near =
  five && new Near(five.section, sitting, bells, { stage: () => stage, light: () => light(), putOut: () => endSitting(), isTogether: () => company.isLit, sitTogether: (on) => company.light(on), changed: refresh });
/** For a while, a sign beside the incense or the flower leads near it. */
const SIGN_MS = 9000;
const signsGo = new Map<HTMLElement, number>();
const putSign = (sign: HTMLElement, x: number, y: number, stays: number) => {
  sign.style.transform = `translate(${Math.min(innerWidth - 26, Math.max(26, x))}px, ${y}px)`;
  sign.dataset["shown"] = "";
  clearTimeout(signsGo.get(sign));
  signsGo.set(sign, window.setTimeout(() => delete sign.dataset["shown"], stays));
};
const showTheSign = (stays = SIGN_MS) => {
  if (!stickAt || !nearSign) return;
  const { left, width, top } = stickAt.getBoundingClientRect();
  putSign(nearSign, left + width / 2, top - 30, stays);
};
if (five && stickAt && near) {
  const length = (minutes = sitting.setting.minutes) => five.say(`${capital(inWords(minutes))}.`);
  takesInHand(stickAt, {
    whole: () => stickAt.getBoundingClientRect().height * WHOLE_STICK,
    minutes: () => (sitting.burns ? sitting.left : sitting.setting.minutes),
    next: (way) => sitting.next(way),
    held: () => near.come(),
    tapped() {
      found("incense");
      /* Whoever touches it for the first time is shown how to set it. */
      if (!sitting.isSet || sitting.burns) return near.come();
      if (sitting.isOut) sitting.clear();
      else light();
      length();
      showTheSign();
      describeIncense();
      refresh();
    },
    slid(minutes) {
      const kept = breakAt(minutes / STICK.whole);
      if (sitting.burns) {
        if (kept >= sitting.left || kept < STICK.least) return;
        sitting.shorten(kept);
        bells.begin(sitting.setting, sitting.lit!);
      } else {
        if (sitting.isOut) sitting.clear();
        if (Math.max(STICK.least, kept) === sitting.setting.minutes) return;
        sitting.set({ minutes: Math.max(STICK.least, kept) });
      }
      navigator.vibrate?.(4);
      length(Math.max(STICK.least, kept));
      describeIncense();
      refresh();
    },
  });
  nearSign!.addEventListener("click", () => near.come());
  stickAt.addEventListener("pointerenter", ({ pointerType }) => pointerType === "mouse" && showTheSign(2600));
  nearSign!.addEventListener("pointerenter", () => showTheSign(2600));
  /* A phone lets a page sound only after a touch, and stops what sounds on a page that is left. The bells of a stick that burned on by itself go on from there. */
  addEventListener("pointerup", () => sitting.burns && !bells.isPlaying && bells.begin(sitting.setting, sitting.lit!));
  if (sitting.burns) phone ? bells.begin(sitting.setting, sitting.lit!) : void bells.bring(sitting.setting);
  else if (sitting.isSet) setTimeout(() => void bells.bring(sitting.setting), BRINGS_BELLS_MS);
}
/* A master's incense burns for itself. A touch makes it the time of a sitting with him. */
for (const [id, altar] of altars)
  altar.section.querySelector("[data-sit-here]")?.addEventListener("click", () => {
    if (sitting.burns) return altar.say(`${capital(inWords(sitting.left))} left.`);
    if (sitting.isOut) sitting.clear();
    light(id);
    altar.say(`${capital(inWords(sitting.setting.minutes))}.`);
    describeIncense();
    refresh();
  });
function describeIncense(): void {
  if (!stickAt) return;
  stickAt.ariaValueNow = String(Math.round(sitting.burns ? sitting.left : sitting.setting.minutes));
  stickAt.ariaValueText = sitting.inWords;
  near?.describe();
}
describeIncense();
/** Another page may have put it out, or taken a sitting out of the sky. */
const catchUp = () => {
  sitting.catchUp();
  if (!sitting.burns && bells.isPlaying) bells.end(undefined);
  describeIncense();
  refresh();
  void dressAgain().catch((error: unknown) => console.error(error));
};
addEventListener("pageshow", ({ persisted }) => persisted && catchUp());
addEventListener("storage", ({ key }) => (key === null || ["incense", "sats", "sit"].some((name) => key === KEPT_UNDER + name)) && catchUp());
const endSitting = () => {
  if (!sitting.burns) return;
  sitting.end();
  bells.end(sitting.setting.last);
  moved();
  describeIncense();
  refresh();
};
const endIt = find<HTMLButtonElement>(document, "[data-end]");
endIt.addEventListener("click", endSitting);
const quiet = new Quiet({
  sits: () => sitting.burns && journey.here === sitting.place && !isNear() && !reading.isOpen && chanting?.stage === undefined && !voice.saying && !carrying.flame && !("names" in root.dataset) && !document.querySelector("dialog[open]"),
  end: endSitting,
  changed: refresh,
});
/** A still page has no frames for the light to rise in, so there it is up, and then down. */
const risen = () => {
  const light = lightAfter(sitting.outFor ?? -1);
  return less.matches ? Math.ceil(light) : light;
};
let warned = false;
const untilItIsOut = new StaysAwake(document, navigator.wakeLock, (on) => {
  if (on || warned) return;
  warned = true;
  five?.say("This browser may let the screen go dark, and then the light can’t be seen. A phone that is charging stays on longer.");
});
let [burning, awake, drawnAs] = [false, false, ""];
if (five)
  setInterval(() => {
    const { burns, standing } = sitting;
    if (burning && !burns) moved();
    sitting.look();
    if (burning !== burns || (burns && near?.isHere)) describeIncense();
    /* No line comes while it burns, and each sitting tells more of when the next one should. */
    if (burning !== burns) planAhead().catch((error: unknown) => console.error(error));
    burning = burns;
    endIt.hidden = !burns || journey.here !== sitting.place;
    const needed = burns || risen() > 0;
    if (needed !== awake) void (needed ? untilItIsOut.keep() : untilItIsOut.letGo());
    awake = needed;
    const as = `${standing.heights.map((height) => Math.ceil(height * 60)).join()} ${burns} ${risen()}`;
    if (as !== drawnAs) refresh();
    drawnAs = as;
    if (less.matches) {
      const before = JSON.stringify(company.lamps);
      keepCompany(1);
      if (JSON.stringify(company.lamps) !== before) refresh();
    }
  }, 1000);
/** The incense in the page's own pixels. */
const stickNow = (): StickNow => {
  const { left, width, bottom, height } = stickAt!.getBoundingClientRect();
  return { x: left + width / 2, y: bottom, whole: height * WHOLE_STICK, ...sitting.standing, burns: sitting.burns, glows: 1 - 0.92 * quiet.dims, bells: near?.hasBells ? sitting.bells : [], ash: sitting.ash };
};

const telling = (id: string): Telling => {
  const altar = altars.get(id)!;
  const bows = 1 - (altar.holdsAll ? LAMPS_BOW * smooth(prayer?.now.near ?? 0) : 0);
  return {
    lit: altar.voicedLamps.map((lit) => lit * bows * (1 + CHANT_BRIGHTENS * ((altar.holdsAll && chanting?.level) || 0))),
    offering: altar.holdsAll ? altar.lit * bows : 0,
    speaks: ONE_ALTAR.indexOf(altar.line.master),
    waits: altar.waits,
    arati: altar.holdsAll ? dimming() : 0,
    inward: less.matches ? 0 : Math.max((altar.holdsAll && Math.max(chanting?.inward ?? 0, PRAYS_IN * (prayer?.now.near ?? 0))) || 0, id === sitting.place ? quiet.inward : 0),
    awake: altar.awake,
    open: altar.holdsAll && !less.matches ? star() : 0,
    risen: id === sitting.place ? risen() : 0,
    glass: id === "within" ? glass() : 0,
    mood: (thing) => ({
      stir: inviting.now?.id === thing ? inviting.now.along : 0,
      near: nears.get(`${id} ${thing}`)?.now ?? 0,
      ...(thing === "keepsake" ? { after: wonderOf(id).after } : {}),
      open: thing === "keepsake" ? wonderOf(id).full : thing in PRASAD ? wonderOf(thing).full : thing === "letter" ? (outFrom === id ? 1 : readLetters.includes(readOn(altar)) ? 0.16 : 0) : thing === "conch" && conchSays && voice.saying === conchSays ? 0.5 + 0.5 * voice.level : thing === "tanpura" && chanting?.level ? 0.35 + 0.65 * chanting.level : thing === "chest" && isChestFull ? AJAR : 0,
    }),
    ...(id === PLATE && { plate: { blank: plate.blank, asked: plate.asked, ...plateHand } }),
    ...(!altar.holdsAll && id === sitting.place && { sitting: { left: sitting.share, glows: 1 - 0.92 * quiet.dims } }),
    ...(altar.holdsAll && { incense: stickNow(), outFor: less.matches ? undefined : sitting.outFor, sky: sitting.sky }),
    bell: dailyBell?.here(id),
    together: company.isLit,
    company: company.lamps,
    offered: altar.offered,
    flower: altar.holdsAll ? flowerNow() : undefined,
    given: !altar.holdsAll && giftNow(gift, new Date())?.before === id ? bloom : undefined,
    white: id === "babaji" ? whiteFlower(new Date()) : undefined,
    held: carrying.altar === id ? carrying.flame : undefined,
    feast: altar.feast,
  };
};

/* Where the visitor looks from: a pointer, or nothing on a phone. */
const looks = () => {
  const { hand } = room;
  return hand ? { x: (hand.x / innerWidth) * 2 - 1, y: 1 - (hand.y / innerHeight) * 2 } : { x: 0, y: 0 };
};
/* In an app the altar is a window that somebody turns in their hand, and the flames feel it. */
const tilting = new Tilting();
phone?.onMove(({ pushed, seconds, ...turned }) => {
  if (less.matches) return;
  tilting.turned(turned, seconds);
  room.carry(pushed, seconds);
});
const moment = () => ({ hour: hour(), month: today().getMonth() + 1, still: still(), looks: looks(), turned: tilting.eye });

/* Going from place to place. The flame goes along. */
const madeReady = new Map<string, Promise<void>>();
function bringPictures(section: HTMLElement): void {
  for (const picture of section.querySelectorAll<HTMLImageElement>("img[data-src]")) {
    picture.src = picture.dataset["src"]!;
    delete picture.dataset["src"];
  }
}
/** What each place that stands is dressed for, and what had come back from sitting when it was. */
const dressedFor = new Map<string, { day: string | undefined; prasad: string }>();
const prasadAt = (id: string) => (id === "altar" ? sitting.prasad : undefined);
const ready = (id: string): Promise<void> => {
  if (!stage) return Promise.resolve();
  const known = madeReady.get(id);
  if (known) return known;
  bringPictures(altars.get(id)!.section);
  const { occasion } = altars.get(id)!;
  const prasad = prasadAt(id);
  const making = stage.add(id, makePlace(id, document.getElementById(id)!, occasion, prasad)).then(() => void dressedFor.set(id, { day: occasion?.id, prasad: JSON.stringify(prasad) }));
  madeReady.set(id, making);
  /* What didn't load is asked for again the next time. */
  making.catch(() => madeReady.delete(id));
  return making;
};
const passingOn = { isLit: () => false, take() {}, round() {}, tapped() {}, letGo: () => true };
const wickIn = (lamp: Element) => {
  const { left, width, bottom, height } = lamp.getBoundingClientRect();
  return { x: left + width / 2, y: bottom - height * 0.24 };
};
const journey: Journey = new Journey({
  get stage() {
    return stage;
  },
  ready: (id) => stage?.hurry(id, ready(id)) ?? Promise.resolve(),
  unreachable: (place) => altars.get(place)!.say("That place didn’t load. Check your connection, and try again."),
  isBusy: () => oneMinute !== undefined || isNear() || reading.isOpen || chanting?.stage !== undefined || ["standing", "carrying", "blessing"].some((one) => one in root.dataset),
  leaves(from, to, seconds) {
    putAwayTheLastLook();
    const [first, second] = [altars.get(from)!, altars.get(to)!];
    rise(false);
    carrying.drop();
    first.say("");
    if (voice.saying) voice.hush();
    chanting?.stop();
    const [out, home] = [from === "altar" && !second.isLit && first.isLit, to === "altar" && second.waits && first.isLit];
    if (!seconds || !(out || home)) return;
    /* The flame goes along: out to a master, or home to light the five. */
    const [own, next] = [out ? (first.section.querySelector(`[data-icon="${to}"] .lamp`) ?? first.lamp) : first.lamp, second.lamp];
    const [a, b] = [wickIn(own), wickIn(next)];
    carrying.perform("on the way", first.lamp, passingOn, seconds * 0.96, (along) => {
      const t = smooth((along - 0.12) / 0.86);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 0.1 * innerHeight * Math.sin(Math.PI * t) };
    });
  },
  arrives(at, from) {
    const altar = altars.get(at)!;
    if (altar.waits && altars.get(from)!.isLit) altar.lightTheLamps();
    altar.kindle();
    void ready(at).then(refresh, console.error);
    arrived(at);
    show(at);
    refresh();
  },
});
/** What an altar says to someone who has just come, if there is something there to find. */
const GREETS: Record<string, string> = {
  jesus: "A storm is on the lake. Rest your hand on the water.",
  babaji: "Touch the mountains, and call.",
  "lahiri-mahasaya": "Hold your hand to his photograph.",
  "sri-yukteswar": "Something is in the sand. Tap it.",
  yogananda: "Sit still, and watch the sea.",
  within: "Look into the glass, and be still. Or touch the lamp, and sit for one minute.",
};
/** How long what is kept today is read before the place says what there is to find. */
const THEN_GREETS_MS = 7000;
const greeted = new Set<string>();
function arrived(at: string): void {
  const altar = altars.get(at)!;
  const kept = altar.keeps;
  if (altar.waits) return altar.sayItWaits();
  if (greeted.has(at)) return;
  greeted.add(at);
  const greet = () => {
    if (stage && !less.matches && GREETS[at] && journey.here === at) altar.say(GREETS[at]);
  };
  if (!kept) return greet();
  altar.say(kept);
  setTimeout(() => altar.says(kept) && greet(), THEN_GREETS_MS);
}
const back = find<HTMLAnchorElement>(document, "[data-back]");
const here = () => altars.get(journey.here)!;
function show(at: string): void {
  back.hidden = at === "altar" && altars.has("altar");
  passIt.hidden = at !== "altar";
}

/* One flower a day, for whoever they like. It opens with what they do here, and in the evening it falls. */
const flowerToday = () => flowerOf(altarDay(new Date()));
const flowersDay = (altar: Altar): FlowerDay => {
  const at = new Date(altar.tendedAt);
  /* A page from before this was kept may have lit the lamps. Then it was in the morning. */
  const lit = altarDay(at) === altarDay(new Date()) ? hourOfDay(at) : BEGINS_AT_HOUR;
  return { lit: altar.waits ? undefined : lit, sat: sitting.today };
};
let gift = recall<Gift | undefined>("gift", undefined);
const flower = five && bringAFlower(five, find<HTMLButtonElement>(five.section, "[data-gift]"));
/** Which day's flower was given a few words. Only that is kept, and never the words. */
let prayed = recall("prayed", "");
/** How the flower looks by now. It never springs open, whatever has just happened. */
let bloom: Bloom | undefined;
const growTheFlower = (seconds: number): void => {
  if (!five) return;
  const [kind, day, hour, by] = [flowerToday(), flowersDay(five), hourOfTheDay(), seconds / OPENS_S];
  const to = opened(day, hour);
  const before = bloom?.seed === kind.seed && !less.matches ? bloom.open : to;
  const gone = fallen(day, hour);
  const holds = prayed === altarDay(new Date());
  bloom = { ...kind, open: Math.max(before - by, Math.min(before + by, to)), gone, holds, light: holds ? HEART.holds * (1 - gone) : 0 };
};
growTheFlower(0);
const toHeart = five && find<HTMLElement>(five.section, "[data-to-heart]");
const prayer =
  five &&
  new Prayer(five.section, {
    phone,
    stage: () => stage,
    given() {
      prayed = altarDay(new Date());
      keep("prayed", prayed);
      refresh();
    },
    changed: refresh,
  });
toHeart?.addEventListener("click", () => prayer?.come());
const flowerNow = (): FlowerNow | undefined => {
  const carried = flower?.now();
  if (!carried || !bloom || !prayer) return undefined;
  const { near, light } = prayer.now;
  const { now, lies, isLaid, lifted } = carried;
  /* From near, one that lies before a picture is held beside the lamp, whose flame would hide it. */
  const beside = isLaid ? smooth(near) * lies.wide : 0;
  return { ...bloom, ...carried, now: { ...now, x: now.x - beside * BESIDE.left, y: now.y - beside * BESIDE.up }, lifted: Math.max(lifted, isLaid ? near * BESIDE.lifted : 0), light: bloom.light + HEART.near * Math.max(near, carried.rests) + light };
};
function bringAFlower(altar: Altar, button: HTMLButtonElement): DayFlower {
  const nameOf = (id: string) => find(altar.section, `[data-icon="${id}"] .name`).textContent;
  const before = () => giftNow(gift, new Date())?.before;
  return new DayFlower(button, altar.section, {
    before,
    bring(to) {
      pressedDay();
      gift = { day: altarDay(new Date()), before: to };
      keep("gift", gift);
      navigator.vibrate?.(8);
      altar.say(`Laid before ${nameOf(to)}. It stays until morning.`);
      refresh();
    },
    first: () => altar.line.master,
    name() {
      const laid = before();
      const next = laid ? ONE_ALTAR[(ONE_ALTAR.indexOf(laid) + 1) % ONE_ALTAR.length]! : altar.line.master;
      const kind = flowerToday().name;
      return laid ? `Today’s flower, a ${kind}, lies before ${nameOf(laid)}. Move it to ${nameOf(next)}` : `Today’s flower, a ${kind}. Lay it before ${nameOf(next)}`;
    },
    moves: () => !less.matches,
    rested() {
      navigator.vibrate?.(12);
      prayer?.come();
    },
    touched() {
      const at = flower?.now()?.lies;
      /* Nothing may lie over a face, so before a picture the sign is under the flower. */
      if (toHeart && at) putSign(toHeart, at.x, before() ? at.y + 30 : at.y - at.wide * 0.6 - 24, SIGN_MS);
    },
  });
}

/* Setting a lamp, lighting them in the morning, and offering the light: carry the flame, or press. */
altars.forEach((altar) => {
  altar.section.querySelector("[data-offer]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    altar.press();
  });
  if (altar.id !== "within") for (const lamp of altar.section.querySelectorAll<HTMLElement>("[data-lamp]")) carrying.from(altar.id, lamp, altar.watching);
  altar.section.addEventListener("click", ({ target }) => {
    if (altar.waits && !(target as Element).closest("a, button, [role=slider]")) altar.lightTheLamps();
  });
});

/* In arati the room dims, and the flame in the hand is nearly all the light there is. */
const dimTheRoom = (seconds: number) => {
  const dimmed = !carrying.flame || carrying.altar !== "altar" || five?.lighting || journey.here !== "altar" ? 0 : "blessing" in root.dataset ? RESTING : 1;
  arati = arati < dimmed ? Math.min(dimmed, arati + seconds / DIMS_S) : Math.max(dimmed, arati - seconds / COMES_BACK_S);
};

/** Says at once what a place says in the end, where nothing can move, or nothing is drawn. */
const tellFound = (altar: Altar): void => {
  altar.say(FOUND[altar.id as keyof typeof FOUND]);
  refresh();
};
const reveal = (altar: Altar): void => {
  const land = worldOf(altar)?.land;
  land?.secret?.();
  if (land && !less.matches) return;
  land?.says?.();
  tellFound(altar);
};

/* The land answers a hand: what is held, what is stirred, and what is tapped. */
const [HOLDS_AFTER_MS, TAPS_WITHIN_MS, STILL_WITHIN_PX] = [170, 320, 12];
altars.forEach((altar) => {
  const { section } = altar;
  let hand: { id: number; x: number; y: number; at: number; holds: number; held: boolean } | undefined;
  const touch = (event: PointerEvent, kind: "down" | "move" | "up" | "tap") => {
    const holds = worldOf(altar)?.touch(event.clientX, event.clientY, kind);
    if (less.matches && worldOf(altar)?.land.says?.()) tellFound(altar);
    return holds;
  };
  section.addEventListener("pointerdown", (event) => {
    if (hand || !event.isPrimary || (event.target as Element).closest("a, button, [data-lamp], [role=slider]")) return;
    const { pointerId: id, clientX: x, clientY: y } = event;
    section.setPointerCapture(id);
    hand = { id, x, y, at: performance.now(), held: false, holds: window.setTimeout(() => hand?.id === id && (hand.held = touch(event, "down") ?? false), HOLDS_AFTER_MS) };
  });
  section.addEventListener("pointermove", (event) => hand?.id === event.pointerId && hand.held && touch(event, "move"));
  const lift = (event: PointerEvent) => {
    if (hand?.id !== event.pointerId) return;
    clearTimeout(hand.holds);
    const { x, y, at, held } = hand;
    hand = undefined;
    if (held) touch(event, "up");
    else if (event.type === "pointerup" && performance.now() - at < TAPS_WITHIN_MS && Math.hypot(event.clientX - x, event.clientY - y) < STILL_WITHIN_PX) touch(event, "tap");
  };
  for (const kind of ["pointerup", "pointercancel"] as const) section.addEventListener(kind, lift);
  if (altar.id !== "within") section.querySelector("[data-secret]")?.addEventListener("click", () => (altar.id === PLATE ? askByKey() : reveal(altar)));
});

/* The photograph that wouldn't be taken. It goes blank under a hand, and comes back for whoever goes on asking. */
const PLATE = "lahiri-mahasaya";
const plate = new Plate();
const plateHand = { x: 0, y: 0 };
/** When a hand came to it, and whether that hand has stayed long enough to be asking. */
let heldAt: number | undefined;
let askedByKey = 0;
const HELD_MS = 260;
const isAsking = () => performance.now() < askedByKey || (heldAt !== undefined && performance.now() - heldAt > HELD_MS);
function askByKey(): void {
  const altar = altars.get(PLATE)!;
  if (less.matches || !stage) return altar.say(FOUND[PLATE]);
  const { left, top, width, height } = find(altar.section, ".picture").getBoundingClientRect();
  Object.assign(plateHand, { x: left + width / 2, y: top + height * 0.4 });
  askedByKey = performance.now() + 5000;
}
const photograph = altars.get(PLATE)?.section.querySelector<HTMLElement>(".picture");
if (photograph) {
  const follow = ({ clientX: x, clientY: y }: PointerEvent) => Object.assign(plateHand, { x, y });
  photograph.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0 || less.matches || !stage) return;
    const since = (heldAt = performance.now());
    follow(event);
    /* Only a hand that stays has the photograph to itself. A quick one opens its story. */
    setTimeout(() => heldAt === since && photograph.setPointerCapture(event.pointerId), HELD_MS);
  });
  photograph.addEventListener("pointermove", (event) => heldAt !== undefined && follow(event));
  let hasAsked = false;
  for (const kind of ["pointerup", "pointercancel"])
    addEventListener(kind, () => {
      if (heldAt === undefined) return;
      hasAsked = isAsking();
      heldAt = undefined;
    });
  /* A hand that was held to it doesn't open its story. */
  photograph.addEventListener(
    "click",
    (event) => {
      if (event.detail === 0 || !hasAsked) return;
      hasAsked = false;
      event.stopPropagation();
      event.preventDefault();
    },
    { capture: true },
  );
}
const askForPhotograph = (seconds: number) => {
  if (!plate.step(isAsking(), seconds)) return;
  askedByKey = 0;
  navigator.vibrate?.(14);
  altars.get(PLATE)!.say(FOUND[PLATE]);
};

/* The glints that lead to a story in the land. */
const glint = () => {
  const altar = here();
  const spots = [...altar.section.querySelectorAll<HTMLElement>(".spot")];
  if (!spots.length) return;
  const seen = worldOf(altar)?.spots() ?? {};
  const shown = spots.filter((spot) => {
    const at = seen[spot.dataset["story"]!];
    spot.hidden = at === undefined;
    return at !== undefined;
  });
  const boxes = [...altar.section.querySelectorAll(".picture, .lamp, .thing, .beside")].map((part) => part.getBoundingClientRect());
  placeGlints(shown.map((spot) => seen[spot.dataset["story"]!]!), boxes, innerWidth).forEach(({ x, y }, i) => (shown[i]!.style.transform = `translate(${x - FINGER / 2}px, ${y - FINGER / 2}px)`));
};

/* Stories. */
const dialog = find<HTMLDialogElement>(document, "[data-dialog]");
altars.forEach((altar) => {
  for (const button of altar.section.querySelectorAll<HTMLElement>("button[data-story]")) {
    button.addEventListener("click", () => {
      const story = altar.stories.find(({ at }) => at === button.dataset["story"]);
      if (!story) return;
      find(dialog, "[data-title]").textContent = story.title;
      find(dialog, "[data-text]").textContent = story.text;
      find(dialog, "[data-sure]").textContent = story.sure;
      find(dialog, "[data-source]").textContent = story.source;
      const beyond = find(dialog, "[data-beyond]");
      beyond.hidden = !TOLD_THERE.includes(altar.id);
      find<HTMLAnchorElement>(beyond, "a").href = `${SAINTS_AND_SAGES}saints-and-sages/${altar.id}`;
      dialog.showModal();
    });
  }
});
dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());

/* One minute: the flame goes up into the dark, becomes the light, and comes home. */
let oneMinute: { ends: number; comeBack(finished: boolean): void } | undefined;
const rise = (finished: boolean) => {
  if (!oneMinute) return;
  clearTimeout(oneMinute.ends);
  oneMinute.comeBack(finished);
  oneMinute = undefined;
  delete root.dataset["sitting"];
};
const sit = (altar: Altar) => {
  if (oneMinute) return;
  altar.kindle();
  root.dataset["sitting"] = "";
  const light = innerLight({ ...wickIn(altar.lamp), size: altar.lamp.getBoundingClientRect().height * 0.72, beat: 1 }, less.matches);
  altar.sendFlame(true);
  oneMinute = {
    ends: window.setTimeout(() => rise(true), SITTING_S * 1000),
    comeBack(finished) {
      light.stop(!finished);
      altar.sendFlame(false);
    },
  };
};
for (const way of document.querySelectorAll("#within :is([data-secret], .lamp)"))
  way.addEventListener("click", (event) => {
    event.stopPropagation();
    sit(altars.get("within")!);
  });
addEventListener("click", () => rise(false));
addEventListener("keydown", (event) => event.key === "Escape" && rise(false));

/* What everything is. */
const names = find<HTMLButtonElement>(document, "button[data-names]");
const keepNamesApart = () => layNames(here().section, stage?.crossing !== undefined);
names.addEventListener("click", () => {
  names.setAttribute("aria-pressed", String(root.toggleAttribute("data-names")));
  keepNamesApart();
});

/* A flame is given to a friend, or comes from one. What draws and sees it is fetched only then. */
const passIt = find<HTMLButtonElement>(document, "[data-pass]");
let passing: Passing | undefined;
let making: Promise<Passing> | undefined;
async function makePassing(altar: Altar): Promise<Passing> {
  const { Passing } = await import("../passing/passing.ts");
  const made = new Passing(find<HTMLDialogElement>(document, "[data-passing]"), { burns: () => !altar.waits, comes: () => (altar.waits ? altar.lightTheLamps() : altar.join()) });
  await made.prepare();
  return made;
}
passIt.addEventListener("click", async () => {
  if (!five) return;
  try {
    passing = await (making ??= makePassing(five));
    if (passing.isOpen || journey.here !== "altar") return;
    chanting?.stop();
    if (voice.saying) voice.hush();
    passing.open();
  } catch (error) {
    console.error(error);
    making = undefined;
    five.say("That didn’t load. Check your connection and try again.");
  }
});

/* The day goes on while the page is open. */
let altarsDay = altarDay(new Date());
const showToday = () => {
  const isNewDay = altarsDay !== altarDay(new Date());
  altarsDay = altarDay(new Date());
  altars.forEach((altar) => altar.lookAtTheDay(isNewDay));
  placeLetter();
  describeIncense();
  gift = recall("gift", gift);
  prayed = recall("prayed", prayed);
  flower?.settle();
  refresh();
  void dressAgain().catch((error: unknown) => console.error(error));
};
/** A day that is kept has begun or ended while the page stands open, or something has come back from sitting. Whatever is in front is dressed first, but not while somebody sits. */
let isDressing = false;
async function dressAgain(): Promise<void> {
  if (isDressing || !stage || sitting.burns) return;
  isDressing = true;
  try {
    for (const id of new Set([journey.here, ...dressedFor.keys()])) {
      const { occasion } = altars.get(id)!;
      const before = dressedFor.get(id);
      if (!before || (before.day === occasion?.id && before.prasad === JSON.stringify(prasadAt(id)))) continue;
      await stage.untilQuiet(id);
      madeReady.delete(id);
      await ready(id);
      if (before.day !== occasion?.id) {
        if (occasion) greeted.delete(id);
        if (journey.here === id && (occasion || altars.get(id)!.waits)) arrived(id);
      }
      refresh();
    }
  } finally {
    isDressing = false;
  }
}
/** Somebody touched the dark lamp on their phone's home screen, and has come to light it. Yesterday's may still be going out. */
const TO_LIGHT = "#light";
function comeToLight(): void {
  if (location.hash !== TO_LIGHT || journey.here !== "altar") return;
  history.replaceState(history.state, "", location.pathname + location.search);
  showToday();
  const five = here();
  const light = (): void => {
    if (five.waits && five.isLit) setTimeout(light, 400);
    else if (five.waits) five.lightTheLamps();
  };
  light();
}
addEventListener("hashchange", comeToLight);
setInterval(showToday, 60_000);
document.addEventListener("visibilitychange", showToday);
addEventListener("altar:hour", (event) => {
  chooseHour((event as CustomEvent<number>).detail);
  refresh();
});

/** How long an altar has stood when its look is kept: before color comes into it, just as it will stand again when someone comes back. */
const LOOKS_LIKE_ITSELF_MS = 800;
const canBeKept = !document.querySelector("[data-day]") && !location.search;
let [stoodSince, isKept] = [Infinity, false];
function rememberLook(now: number): void {
  if (!stage || isKept || !canBeKept || (now - stoodSince < LOOKS_LIKE_ITSELF_MS && !less.matches) || stoodSince === Infinity) return;
  isKept = true;
  const { id, waits, offered } = here();
  if (id === first && !stage.crossing && !isNear() && !offered.length) stage.drawForAnyDay(() => keepLook(canvas, id, waits));
}
/** The altar itself is there, or another place is wanted. */
function putAwayTheLastLook(): void {
  delete root.dataset["looked"];
  find(document, "[data-last-look]").removeAttribute("style");
}

/* Drawing. */
let [drawnAt, framedAt] = [performance.now(), performance.now()];
const frame = (now: number) => {
  requestAnimationFrame(frame);
  if (less.matches || document.hidden || passing?.isOpen) return;
  /* A frame in which nothing is drawn takes its time too. */
  const seconds = Math.min(0.05, Math.max(0, now - framedAt) / 1000);
  framedAt = now;
  room.calm = calm();
  dimTheRoom(seconds);
  growTheFlower(seconds);
  quiet.step(seconds);
  keepCompany(seconds);
  near?.step(seconds);
  prayer?.step(seconds);
  if (journey.here === "altar" && !reading.isOpen && !isNear()) inviting.step(still(), seconds);
  nears.forEach((near) => (near.now += (near.to - near.now) * (1 - Math.exp(-seconds / (near.to ? WARMS_S : COOLS_S)))));
  askForPhotograph(seconds);
  if (stage && !stage.step(now, drawnAt)) return;
  rememberLook(now);
  const words = worldOf(here())?.land.says?.();
  if (words) here().say(words);
  glint();
  layBlessings();
  keepNamesApart();
  drawnAt = now;
  room.breathe(now);
};
function drawStill(): void {
  requestAnimationFrame((now) => {
    dimTheRoom(0);
    growTheFlower(0);
    stage?.step(now, now);
    near?.step(0);
    prayer?.step(0);
    rememberLook(now);
    glint();
    layBlessings();
    keepNamesApart();
    flower?.settle();
  });
}

const first = here().id;
/** After this long the altar has come up over its last look, as place.css has it. */
const COVERED_MS = 1000;
const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** Without the graphics card there are still the pictures, the words and an icon for each thing. */
function standPlain(error: unknown): void {
  console.error(error);
  stage = undefined;
  root.dataset["flat"] = "";
  altars.forEach(({ section }) => bringPictures(section));
  canvas.dataset["drawn"] = "";
}
async function open(): Promise<void> {
  let front = here();
  try {
    stage = new Stage(canvas, { still: () => less.matches, moment, telling, color: () => askedColor });
    await document.fonts.ready;
    /* The visitor may have gone on while this was on its way. */
    do {
      front = here();
      stage.here = front.id;
      await ready(front.id);
    } while (front !== here());
    stoodSince = performance.now();
  } catch (error) {
    standPlain(error);
  }
  front.kindle();
  if (location.hash === NEAR && front.id === "altar") near?.come();
  if (location.hash === PRAYER && front.id === "altar") prayer?.come();
  arrived(front.id);
  show(front.id);
  comeToLight();
  requestAnimationFrame(frame);
  refresh();
  setTimeout(putAwayTheLastLook, COVERED_MS);
  if (ownDay) openLetter(front);
  await pause(REST_AFTER_FIRST_MS);
  readyTheFlame();
  await stage?.warm(front.id);
  for (const id of PLACES) {
    if (!altars.has(id) || madeReady.has(id)) continue;
    await stage?.untilQuiet(id);
    await ready(id).catch((error: unknown) => console.error(error));
    await pause(BETWEEN_PLACES_MS);
  }
}

const sizes = new ResizeObserver(() => {
  stage?.remeasure();
  refresh();
});
sizes.observe(find(document, "[data-window]"));
less.addEventListener("change", refresh);
const watchTheCanvas = () => {
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    delete canvas.dataset["drawn"];
  });
  canvas.addEventListener("webglcontextrestored", () => {
    stage?.restart();
    refresh();
  });
};
watchTheCanvas();
regain({
  isGone: () => stage?.isGone ?? false,
  /* Everything that was lit and set is kept, but not what somebody hears, holds, reads or sits through just now. */
  mayBeginAgain: () =>
    !voice.saying && !bells.isPlaying && chanting?.stage === undefined && !carrying.flame && !reading.isOpen && !oneMinute && !prayer?.isHere && !document.querySelector("dialog[open]") && (standsByItself() || !("standing" in root.dataset)),
  goOn() {
    try {
      canvas = stage!.renew();
      watchTheCanvas();
    } catch (error) {
      standPlain(error);
    }
    refresh();
  },
});
letItStand({ still, hour });
void open();
