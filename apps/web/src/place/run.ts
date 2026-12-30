import { altarDay, Asking, dayName, dayNumber, fallen, FOUND, type Gift, giftNow, Inviting, lightAfter, lightAt, ONE_ALTAR, PLACES, Shy, SITTING_S, starInStillness } from "@yogananda/core";
import { StaysAwake } from "../altar/awake.ts";
import { KINDS } from "../altar/blossom.ts";
import { Carrying } from "../altar/carry.ts";
import { Garland } from "../altar/garland.ts";
import { DayFlower } from "../altar/gift.ts";
import { innerLight } from "../altar/inner.ts";
import { keep, recall } from "../altar/keep.ts";
import { letItStand } from "../altar/stand.ts";
import { Incense } from "../altar/stick.ts";
import type { Spoken } from "../line/spoken.ts";
import { voice } from "../line/voice.ts";
import { room } from "../scenes/room.ts";
import type { Stage } from "../world/stage.ts";
import type { Telling } from "../world/telling.ts";
import { Altar, WAITING } from "./altar.ts";
import { askedColor, chooseHour, find, hour, hourOfTheClock, less, smooth, today } from "./clock.ts";
import { FINGER, placeGlints } from "./glints.ts";
import { Journey } from "./journey.ts";
import { Reading } from "./letter.ts";
import { moved, stillness } from "./stillness.ts";

/** How quickly the room dims around a flame that is lifted before the five, and how slowly it comes back, in seconds. */
const [DIMS_S, COMES_BACK_S] = [0.9, 2.2];
const RESTING = 0.42;
/** How much light is gone from a picture then, and from one whose lamp isn't lit. */
const [IN_ARATI, UNLIT] = [0.86, 0.8];
/** On the last altar, how long to be still before the light starts to form, and how long it takes. */
const LIGHT = { waits: 5, comes: 11, goes: 1.4 };
/** The air settles around someone who sits still, and stirs again when they do. */
const HUSH = { waits: 4, comes: 14, goes: 1.5 };
/** A movement closes the star over the altar of five in this many seconds, whatever its own slow rhythm. */
const STAR_CLOSES_S = 2.5;
/** How quickly a thing warms to a hand, and cools. */
const [WARMS_S, COOLS_S] = [0.18, 0.7];
/** The other places are made ready one at a time, once the first is burning. */
const [REST_AFTER_FIRST_MS, BETWEEN_PLACES_MS] = [6500, 900];

const root = document.documentElement;
const canvas = find<HTMLCanvasElement>(document, "[data-world]");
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

/** The room dims around a flame lifted before the five. A still page has no frames for the light to come back in, so it doesn't. */
let arati = 0;
const dimming = () => (less.matches ? 0 : smooth(arati));

/* What lies on the altar. One thing stirs now and then, and each warms to a hand. */
const THINGS = ["letter", "book", "mala", "conch", "bowl", "mirror", "chest"];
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
const book = document.querySelector<HTMLElement>("[data-thing=book]");
if (recall("place", undefined)) book?.setAttribute("data-stopped", "");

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
  reading.open(altar.line, headingOf(altar), altar.occasion, from);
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

/* Incense. It keeps the time of a sitting. When it is out, the light on the altar rises. */
const incense = five && new Incense(find(five.section, "[data-incense]"), {
  fire: () => {
    if (five.waits) five.lightTheLamps();
    return five.isLit && !five.lighting;
  },
  say: (words) => five.say(words),
  changed: refresh,
});
/** A still page has no frames for the light to rise in, so there it is up, and then down. */
const risen = () => {
  const light = lightAfter(incense?.outFor ?? -1);
  return less.matches ? Math.ceil(light) : light;
};
let warned = false;
const untilItIsOut = new StaysAwake(document, navigator.wakeLock, (on) => {
  if (on || warned) return;
  warned = true;
  five?.say("This browser may let the screen go dark, and then the light can’t be seen. A phone that is charging stays on longer.");
});
let [burning, awake, drawnAs] = [false, false, ""];
if (incense)
  setInterval(() => {
    const { burns, height } = incense.standing();
    if (burning && !burns) {
      moved();
      incense.describe();
    }
    burning = burns;
    const needed = burns || risen() > 0;
    if (needed !== awake) void (needed ? untilItIsOut.keep() : untilItIsOut.letGo());
    awake = needed;
    const as = `${Math.ceil(height * 60)} ${burns} ${risen()}`;
    if (as !== drawnAs) refresh();
    drawnAs = as;
  }, 1000);

const telling = (id: string): Telling => {
  const altar = altars.get(id)!;
  return {
    lit: altar.voicedLamps,
    offering: altar.holdsAll ? altar.lit : 0,
    speaks: ONE_ALTAR.indexOf(altar.line.master),
    waits: altar.waits,
    arati: altar.holdsAll ? dimming() : 0,
    awake: altar.awake,
    open: altar.holdsAll && !less.matches ? star() : 0,
    risen: altar.holdsAll ? risen() : 0,
    glass: id === "within" ? glass() : 0,
    mood: (thing) => ({
      stir: inviting.now?.id === thing ? inviting.now.along : 0,
      near: nears.get(`${id} ${thing}`)?.now ?? 0,
      open: thing === "letter" ? (outFrom === id ? 1 : readLetters.includes(readOn(altar)) ? 0.16 : 0) : thing === "conch" && conchSays && voice.saying === conchSays ? 0.5 + 0.5 * voice.level : 0,
    }),
    ...(altar.holdsAll && incense && { incense: { ...incense.place, ...incense.standing() } }),
    offered: altar.offered,
    held: carrying.altar === id ? carrying.flame : undefined,
    feast: altar.feast,
  };
};

/* Where the visitor looks from: a pointer, or nothing on a phone. */
const looks = () => {
  const { hand } = room;
  return hand ? { x: (hand.x / innerWidth) * 2 - 1, y: 1 - (hand.y / innerHeight) * 2 } : { x: 0, y: 0 };
};
const moment = () => ({ hour: hour(), month: today().getMonth() + 1, still: still(), looks: looks() });

/* Going from place to place. The flame goes along. */
const madeReady = new Map<string, Promise<void>>();
const ready = (id: string): Promise<void> => {
  if (!stage) return Promise.resolve();
  const known = madeReady.get(id);
  if (known) return known;
  const making = import("../world/places.ts").then(async ({ makePlace }) => stage!.add(id, await makePlace(id, document.getElementById(id)!)));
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
  ready,
  unreachable: (place) => altars.get(place)!.say("That place didn’t load. Check your connection, and try again."),
  leaves(from, to, seconds) {
    const [first, second] = [altars.get(from)!, altars.get(to)!];
    rise(false);
    carrying.drop();
    first.say("");
    if (voice.saying) voice.hush();
    if (from === "altar" && second.isLit === false && first.isLit && seconds) {
      const [own, next] = [first.section.querySelector(`[data-icon="${to}"] .lamp`) ?? first.lamp, second.lamp];
      carrying.perform("on the way", first.lamp, passingOn, seconds * 0.96, (along) => {
        const [a, b, t] = [wickIn(own), wickIn(next), smooth((along - 0.12) / 0.86)];
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 0.1 * innerHeight * Math.sin(Math.PI * t) };
      });
    }
  },
  arrives(at) {
    altars.get(at)!.kindle();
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
  "lahiri-mahasaya": "The photograph came out blank. Hold your hand to it, and ask.",
  "sri-yukteswar": "Something is in the sand. Tap it.",
  yogananda: "Sit still, and watch the sea.",
  within: "Look into the glass, and be still. Or touch the lamp, and sit for one minute.",
};
const greeted = new Set<string>();
function arrived(at: string): void {
  const words = GREETS[at];
  if (!words || !stage || less.matches || greeted.has(at) || (at === PLATE && plate?.section.dataset["plate"] !== "blank")) return;
  greeted.add(at);
  altars.get(at)!.say(words);
}
const back = find<HTMLAnchorElement>(document, "[data-back]");
const here = () => altars.get(journey.here)!;
function show(at: string): void {
  back.hidden = at === "altar" && altars.has("altar");
  garlands.forEach((one) => (one.seen = one.altar.id === at));
  hangGarlands();
}

/* The flowers are fresh each day. They dim with the light, warm by their lamp, and swing in the air. */
const garlands = [...document.querySelectorAll<HTMLCanvasElement>(".garland")].map((own, i) => {
  const altar = altars.get(own.closest<HTMLElement>("[data-place]")!.id)!;
  const nth = Math.max(0, ONE_ALTAR.indexOf(own.closest<HTMLElement>("[data-icon]")?.dataset["icon"] ?? ""));
  const light = () => {
    const { day, lamps } = lightAt(hour());
    const { flame } = carrying;
    const box = flame && own.getBoundingClientRect();
    const byHand = box ? Math.exp(-Math.hypot(flame.x - box.left - box.width / 2, flame.y - box.top - box.height / 2) / (0.22 * innerHeight)) : 0;
    const dimmed = altar.holdsAll ? 1 - 0.55 * dimming() : 1;
    const lamp = (altar.lamps[nth] ?? 0) * (0.25 + 0.75 * lamps) * Math.min(1.3, worldOf(altar)?.stand.flame(nth).height ?? 1) * (altar.holdsAll ? 0.62 : 1);
    return { day: day * dimmed, lamp: Math.min(1.5, Math.max(lamp + byHand * 0.7, (stage?.color ?? 0) * (0.2 + 0.75 * day))) };
  };
  return { altar, seen: false, garland: new Garland(own, own.dataset["flower"]!, dayNumber(today()) * 31 + i, light, (x, y, pace) => worldOf(altar)?.shed([x / room.high, y / room.high], pace)) };
});
const hangGarlands = () => garlands.forEach(({ garland, seen }) => seen && garland.hang(room.high));

/* One flower a day, for whoever they like. */
let gift = recall<Gift | undefined>("gift", undefined);
const flower = five && bringAFlower(five, find<HTMLButtonElement>(five.section, "[data-gift]"));
function bringAFlower(altar: Altar, button: HTMLButtonElement): DayFlower {
  const nameOf = (id: string) => find(altar.section, `[data-icon="${id}"] .name`).textContent;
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
    light() {
      const { day: bright, lamps } = lightAt(hour());
      return { day: bright * (1 - 0.55 * dimming()), lamp: Math.max(altar.lit * 0.85 * (0.25 + 0.75 * lamps), (stage?.color ?? 0) * bright * 0.85) };
    },
    shed: (x, y) => worldOf(altar)?.shed([x / room.high, y / room.high], [0, 0.03]),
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

/* The flame in the hand lights the pictures it passes. In arati the room dims, and it is nearly all the light there is. */
const pictures = [...document.querySelectorAll<HTMLElement>(".picture")];
let handLights = false;
const lightPictures = (seconds: number) => {
  const { flame } = carrying;
  const dimmed = !flame || carrying.altar !== "altar" || five?.lighting || journey.here !== "altar" ? 0 : "blessing" in root.dataset ? RESTING : 1;
  arati = arati < dimmed ? Math.min(dimmed, arati + seconds / DIMS_S) : Math.max(dimmed, arati - seconds / COMES_BACK_S);
  const bright = lightAt(hour()).day;
  five?.lamps.forEach((lit, i) => {
    const dim = Math.max(IN_ARATI * dimming(), UNLIT * (1 - lit) * (1 - 0.6 * bright)).toFixed(2);
    const picture = five.section.querySelector<HTMLElement>(`[data-icon="${ONE_ALTAR[i]}"] .picture`);
    if (picture && picture.style.getPropertyValue("--dim") !== dim) picture.style.setProperty("--dim", dim);
  });
  if (flame || handLights) {
    for (const picture of pictures) {
      const box = picture.getBoundingClientRect();
      const [x, y] = flame ? [flame.x - box.left, flame.y - flame.size * 0.5 - box.top] : [0, 0];
      const beyond = Math.hypot(Math.max(0, -x, x - box.width), Math.max(0, -y, y - box.height));
      picture.style.setProperty("--hand", flame ? Math.exp(-beyond / (0.13 * innerHeight)).toFixed(3) : "0");
      picture.style.setProperty("--hand-x", `${Math.round(x)}px`);
      picture.style.setProperty("--hand-y", `${Math.round(y)}px`);
    }
  }
  handLights = flame !== undefined;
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
  if (altar.id !== "within") section.querySelector("[data-secret]")?.addEventListener("click", () => (altar.id === PLATE ? develop() : reveal(altar)));
});

/* The photograph that wouldn't be taken. Each day it is blank until it is asked for, with a hand held to it. */
const PLATE = "lahiri-mahasaya";
const plate = altars.get(PLATE);
const asking = new Asking();
let isAsking = false;
/** Whether the touch that is under way, or has just ended, asked for the photograph. */
let hasAsked = false;
function develop(): void {
  if (!plate || plate.section.dataset["plate"] !== "blank") return;
  plate.section.dataset["plate"] = "developing";
  keep("asked", altarDay(new Date()));
  navigator.vibrate?.(14);
  plate.say(FOUND[PLATE]);
}
const layPlate = () => {
  if (!plate || ownDay || recall("asked", "") === altarDay(new Date()) || less.matches) return;
  plate.section.dataset["plate"] = "blank";
  asking.asked = false;
  asking.far = 0;
};
layPlate();
if (plate) {
  const picture = find(plate.section, ".picture");
  const follow = ({ clientX, clientY }: PointerEvent) => {
    const { left, top } = picture.getBoundingClientRect();
    picture.style.setProperty("--ask-x", `${clientX - left}px`);
    picture.style.setProperty("--ask-y", `${clientY - top}px`);
  };
  picture.addEventListener("pointerdown", (event) => {
    hasAsked = isAsking = plate.section.dataset["plate"] === "blank";
    if (!isAsking) return;
    picture.setPointerCapture(event.pointerId);
    follow(event);
  });
  picture.addEventListener("pointermove", (event) => isAsking && follow(event));
  for (const kind of ["pointerup", "pointercancel"]) picture.addEventListener(kind, () => (isAsking = false));
  /* A touch that asks for it doesn't open its story. */
  picture.addEventListener(
    "click",
    (event) => {
      if (event.detail === 0 || !hasAsked) return;
      event.stopPropagation();
      event.preventDefault();
    },
    { capture: true },
  );
  picture.addEventListener("animationend", () => delete plate.section.dataset["plate"]);
}
const askForPhotograph = (seconds: number) => {
  if (!plate || plate.section.dataset["plate"] !== "blank") return;
  asking.step(isAsking, seconds);
  find(plate.section, ".picture").style.setProperty("--asked", asking.far.toFixed(3));
  if (asking.asked) develop();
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
  const boxes = [...altar.section.querySelectorAll(".picture, .lamp, .letter-thing, .beside")].map((part) => part.getBoundingClientRect());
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
      dialog.showModal();
    });
  }
});
dialog.addEventListener("click", (event) => event.target === dialog && dialog.close());

/* One minute: the flame goes up into the dark, becomes the light, and comes home. */
let sitting: { ends: number; comeBack(finished: boolean): void } | undefined;
const rise = (finished: boolean) => {
  if (!sitting) return;
  clearTimeout(sitting.ends);
  sitting.comeBack(finished);
  sitting = undefined;
  delete root.dataset["sitting"];
};
const sit = (altar: Altar) => {
  if (sitting) return;
  altar.kindle();
  root.dataset["sitting"] = "";
  const light = innerLight({ ...wickIn(altar.lamp), size: altar.lamp.getBoundingClientRect().height * 0.72, beat: 1 }, less.matches);
  altar.sendFlame(true);
  sitting = {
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
names.addEventListener("click", () => names.setAttribute("aria-pressed", String(root.toggleAttribute("data-names"))));

/* The day goes on while the page is open. */
let altarsDay = altarDay(new Date());
const showToday = () => {
  const isNewDay = altarsDay !== altarDay(new Date());
  altarsDay = altarDay(new Date());
  altars.forEach((altar) => altar.lookAtTheDay(isNewDay));
  if (isNewDay) layPlate();
  placeLetter();
  incense?.describe();
  gift = recall("gift", gift);
  flower?.settle();
  refresh();
};
setInterval(showToday, 60_000);
document.addEventListener("visibilitychange", showToday);
addEventListener("altar:hour", (event) => {
  chooseHour((event as CustomEvent<number>).detail);
  refresh();
});

/* Drawing. */
let drawnAt = performance.now();
const frame = (now: number) => {
  requestAnimationFrame(frame);
  if (less.matches || document.hidden) return;
  const seconds = Math.min(0.05, Math.max(0, now - drawnAt) / 1000);
  room.calm = hush();
  lightPictures(seconds);
  if (journey.here === "altar" && !reading.isOpen) inviting.step(still(), seconds);
  nears.forEach((near) => (near.now += (near.to - near.now) * (1 - Math.exp(-seconds / (near.to ? WARMS_S : COOLS_S)))));
  if (journey.here === PLATE) askForPhotograph(seconds);
  if (stage && !stage.step(now, drawnAt)) return;
  const words = worldOf(here())?.land.says?.();
  if (words) here().say(words);
  glint();
  drawnAt = now;
  room.breathe(now);
  for (const { garland, seen } of garlands) if (seen) garland.swing(room.high, (left, top) => room.from(left, top), seconds);
  flower?.draw();
};
function drawStill(): void {
  requestAnimationFrame((now) => {
    lightPictures(0);
    stage?.step(now, now);
    glint();
    hangGarlands();
    flower?.settle();
  });
}

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
async function open(): Promise<void> {
  let first = here();
  try {
    const { Stage: Drawn } = await import("../world/stage.ts");
    stage = new Drawn(canvas, { still: () => less.matches, moment, telling, color: () => askedColor });
    await document.fonts.ready;
    /* The visitor may have gone on while this was on its way. */
    do {
      first = here();
      stage.here = first.id;
      await ready(first.id);
    } while (first !== here());
  } catch (error) {
    console.error(error);
    stage = undefined;
    root.dataset["flat"] = "";
    canvas.dataset["drawn"] = "";
  }
  first.kindle();
  if (first.waits) first.say(WAITING);
  else arrived(first.id);
  show(first.id);
  requestAnimationFrame(frame);
  refresh();
  if (ownDay) openLetter(first);
  await pause(REST_AFTER_FIRST_MS);
  for (const id of PLACES) {
    if (!altars.has(id) || madeReady.has(id)) continue;
    await ready(id).catch((error: unknown) => console.error(error));
    await pause(BETWEEN_PLACES_MS);
  }
  carrying.warm();
}

const sizes = new ResizeObserver(() => {
  stage?.remeasure();
  hangGarlands();
  refresh();
});
sizes.observe(find(document, "[data-window]"));
less.addEventListener("change", refresh);
canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
canvas.addEventListener("webglcontextrestored", () => {
  stage?.restart();
  refresh();
});
letItStand({ still, hour });
void open();
