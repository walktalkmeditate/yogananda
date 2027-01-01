import { dayOf, hourOf, inExactWords, isSat, lightAway, partOfDay, phraseOf, type PrasadName, prasadOf, ragaOf, type Sat, type SkyYear, songOf, Tilting, withoutSat, withSat, withWords, type YearSong, yearsOf } from "@yogananda/core";
import { incenseHere } from "../altar/incense.ts";
import { keep, KEPT_UNDER, recall } from "../altar/keep.ts";
import { rename } from "../icons/names.ts";
import { find, less, smooth } from "../place/clock.ts";
import { phoneHere } from "../phone/phone.ts";
import { keepDetail } from "../scenes/detail.ts";
import { Singer } from "../sound/song.ts";
import { regain } from "../world/regain.ts";
import GALAXIES from "./galaxies.bin?url";
import { follow } from "./hand.ts";
import { ALL, type Drawing, Heavens, outOf } from "./heavens.ts";
import { Plain } from "./plain.ts";
import { spotOf } from "./ribbons.ts";
import { isBright, saidAt } from "./says.ts";
import { nextIn, under, type Under } from "./under.ts";
import { layOut, seatedFrom, seen, type View } from "./view.ts";
import { Way } from "./way.ts";
import { fromYear, ROUND, toward, wrap } from "./worlds.ts";

const DAY_MS = 86_400_000;
const TURN = 2 * Math.PI;
/** In radians: how it is turned at first, and how far it can be leaned. */
const [FIRST, LEANS_MOST] = [{ yaw: -0.16, pitch: 0.46 }, 1.45];
/** In radians a second: how the years go round their star. How soon a turn by a hand wears off. */
const [GOES_ROUND, WEARS_OFF] = [0.006, 2.4];
/** All of it sways by itself, so far to each side, in radians, and never so far that a year is seen from its edge. */
const SWAYS = { wide: 0.3, pace: 0.04 };
/** And so far with a phone that is turned in a hand, as if one looked around it. */
const LOOKS_AROUND = 0.5;
/** In seconds: how long a year takes to grow when it is opened, and how soon new sittings are golden. */
const [GROWS_S, GOLD_S] = [2.6, 2.4];
/** How far out a year reaches as it begins to grow, and with the trails of the other stars once it has grown. */
const GROWN = [0.2, 1.75] as const;
/** In seconds: how long all of the way takes by itself, how long a shorter one does at least, and how much longer for each power of e. How soon another year is there. */
const [ROUND_S, LEAST_S, STEP_S, COMES_S] = [62, 1.4, 0.5, 1.6];
/** Nearer than this to where all of a year is seen, or whoever sits, somebody is there. */
const AT_PLACE = 0.12;
/** How far an arrow on the keyboard goes, and a wheel for somebody who wants less motion. */
const [KEY_PUSH, STILL_STEP] = [1.6, 0.22];
/** So many points are as many as most graphics cards can do. */
const MOST_POINTS = 3.2e6;
/** How soon the sky goes over to the song, and back. And how often a still one looks where the song is, in milliseconds. */
const [FOLLOWS, LISTENS_MS] = [1.6, 200];

const canvas = find<HTMLCanvasElement>(document, "[data-sky]");
const foot = {
  whole: find(document, ".foot"),
  one: find(document, "[data-one]"),
  told: find(document, "[data-told]"),
  words: find(document, "[data-words]"),
  write: find<HTMLTextAreaElement>(document, "[data-write]"),
  says: find(document, "[data-says]"),
  ragas: [...document.querySelectorAll<HTMLElement>("[data-raga]")],
  empty: find(document, "[data-empty]"),
  sit: find(document, "[data-sit]"),
  home: find(document, "[data-home]"),
  travel: find(document, "[data-travel]"),
  before: find(document, "[data-before]"),
  pen: find(document, "[data-pen]"),
  away: find(document, "[data-away]"),
  undo: find(document, "[data-undo]"),
  next: find(document, "[data-next]"),
  hear: find(document, "[data-hear]"),
  picture: find<HTMLButtonElement>(document, "[data-picture]"),
};
const says = [...foot.says.querySelectorAll<HTMLElement>("blockquote")];

const kept = (): Sat[] => recall<unknown[]>("sats", []).filter(isSat);
/* A stick may have burned down since the altar was last open, or does while somebody is here. */
const incense = incenseHere();
incense.look();
let sats = kept();
let years: SkyYear[] = [];
let brought = new Map<number, PrasadName>();
/** What has come since somebody last looked. They see it arrive. */
const seenUntil = recall<number>("sky-seen", sats.at(-2)?.at ?? 0);
const fresh = new Set(sats.map(({ at }) => at).filter((at) => at > seenUntil));
if (sats.length) keep("sky-seen", Math.max(seenUntil, sats.at(-1)!.at));

const drawing: Drawing = (() => {
  try {
    return new Heavens(canvas);
  } catch {
    /* A canvas that was asked for one kind of drawing can't do another. */
    const other = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(other);
    return new Plain(other);
  }
})();
const surface = find<HTMLCanvasElement>(document, "[data-sky]");
const heavens = drawing instanceof Heavens ? drawing : undefined;

/** Hands the sky what it is made of. */
function tellYears(): void {
  const [now, ahead] = [Date.now(), -new Date().getTimezoneOffset()];
  years = yearsOf(sats, now, ahead);
  brought = new Map(Object.entries(prasadOf(sats, now, ahead).lies).flatMap(([name, all]) => all.map((at) => [at, name as PrasadName] as const)));
  drawing.years(years, fresh, brought);
}
tellYears();

let view: View = layOut(innerWidth, innerHeight);
let detail = 1;
const ways = { home: () => Math.log(view.home), seated: () => Math.log(seatedFrom(view)) };
const way = new Way(ways.home());
let front = years.length - 1;
let at = front;
let chosen: Sat | undefined;
/** What was just taken out, until something else is touched. */
let gone: Sat | undefined;
let turn = { ...FIRST };
let pace = { yaw: 0, pitch: 0 };
let [turned, time] = [0, 0];
let growth = less.matches || !heavens || !years.length ? 1 : 0;
let goldFor = less.matches ? GOLD_S : 0;
/** What is heard of whom: a year, or one sitting. And how far the sky has gone over to it. */
type Heard = { year: SkyYear; whole: YearSong } | { sat: Sat };
let song: Heard | undefined;
let sings = 0;
let sung = { nth: -1, out: 0 };

/* ---- Drawing ---- */

const tilting = new Tilting();
phoneHere()?.onMove(({ seconds, ...turned }) => less.matches || tilting.turned(turned, seconds));
const turnNow = (): typeof turn => ({ yaw: turn.yaw + SWAYS.wide * Math.sin(time * SWAYS.pace) - tilting.eye.x * LOOKS_AROUND, pitch: turn.pitch + tilting.eye.y * LOOKS_AROUND });

function draw(): void {
  const year = years[front];
  const breath = less.matches ? 1 : 0.82 + 0.18 * Math.sin(time * 1.6);
  const nth = year && chosen ? year.sats.indexOf(chosen) : -1;
  drawing.draw({
    eye: { ...turnNow(), away: way.away },
    far: way.far,
    turned,
    time,
    at,
    front,
    chosen: nth < 0 ? undefined : nth,
    fresh: 0.85 * breath * smooth(goldFor / GOLD_S),
    whole: growth < 1 ? GROWN[0] + (GROWN[1] - GROWN[0]) * smooth(growth) : ALL,
    sings,
    ...sung,
    isStill: less.matches,
  });
}

const detailFor = keepDetail();
let drawnAt = performance.now();
function step(now: number): void {
  requestAnimationFrame(step);
  if (less.matches) return;
  const took = now - drawnAt;
  const passed = Math.min(0.05, took / 1000);
  drawnAt = now;
  const fine = detailFor(took);
  if (fine !== detail) {
    detail = fine;
    fit();
  }
  time += passed;
  turned += passed * GOES_ROUND;
  const isResting = way.isResting;
  way.step(passed);
  if (!hands.isHeld()) {
    lean(pace.yaw * passed, pace.pitch * passed);
    const wears = Math.exp(-passed * WEARS_OFF);
    pace = { yaw: pace.yaw * wears, pitch: pace.pitch * wears };
  }
  if (growth < 1) growth += passed / GROWS_S;
  else goldFor += passed;
  const goes = front - at;
  at = Math.abs(goes) < 0.002 ? front : at + Math.sign(goes) * Math.min(Math.abs(goes), (passed / COMES_S) * (0.25 + 2.2 * Math.min(1, Math.abs(goes))));
  listen(passed);
  if (!isResting) place();
  draw();
}

/** The sky goes along with what is heard: with each note its sitting lights up, and a ring goes out through the days. */
function listen(passed = 0): void {
  const now = singer.at;
  const isYear = song && "year" in song && song.year.from === years[front]?.from;
  sings += ((isYear && now !== undefined ? 1 : 0) - sings) * (less.matches ? 1 : 1 - Math.exp(-passed * FOLLOWS));
  if (!song || !("year" in song) || now === undefined) return;
  const { year, whole } = song;
  const last = whole.notes.findLast((note) => note.sat !== undefined && note.at <= now);
  const day = whole.dayAt(now);
  sung = { nth: last ? year.sats.findIndex(({ at }) => at === last.sat) : -1, out: now < whole.lead ? 0 : outOf(day, year) };
  const { raga } = whole.ragas.findLast((one) => one.at <= now) ?? {};
  if (raga) sayRaga(raga);
}

/** A sky for someone who wants less motion is drawn when something in it has changed. */
function refresh(): void {
  if (!less.matches) return;
  at = front;
  place();
  listen();
  draw();
}

const fit = (): void => drawing.fit(view, Math.min(devicePixelRatio || 1, 2, Math.sqrt(MOST_POINTS / (view.wide * view.high))) * detail);
function size(): void {
  const before = [ways.home(), ways.seated()];
  const placeOf = (far: number): number => before.findIndex((place) => between(far, place) < AT_PLACE);
  const [here, goal] = [placeOf(way.far), way.goal];
  view = layOut(innerWidth, innerHeight);
  /* Whoever is at a place, or on the way to one, comes to where that is now. */
  const moved = [ways.home(), ways.seated()].map((place, i) => place - before[i]!);
  if (goal !== undefined) way.aim(goal + (moved[placeOf(goal)] ?? 0));
  else if (here >= 0) way.goTo(way.far + moved[here]!);
  fit();
  place();
  draw();
}

/* ---- Where somebody is ---- */

/** How far it is from one place to another, the shorter way round. */
function between(one: number, other: number): number {
  const out = wrap(one - other);
  return Math.min(out, ROUND - out);
}
const atHome = (): boolean => between(way.far, ways.home()) < AT_PLACE;

function goTo(far: number, seconds = LEAST_S + STEP_S * Math.abs(far - way.far)): void {
  pace = { yaw: 0, pitch: 0 };
  if (less.matches) way.goTo(far);
  else way.travelTo(far, seconds);
  place();
  refresh();
}
function goHome(): void {
  way.stop();
  if (atHome()) return place();
  const [out, into] = [toward(way.far, ways.home(), 1), toward(way.far, ways.home(), -1)];
  goTo(out - way.far < way.far - into ? out : into);
}
/** All the way round, and home again. Somebody who wants less motion goes from one place on it to the next. */
function travel(): void {
  if (way.isTravelling) {
    way.stop();
    return place();
  }
  choose(undefined);
  if (!less.matches) return goTo(toward(way.far, ways.home(), 1), ROUND_S);
  const stops = [ways.home(), Math.log(300), ways.seated()].map((far) => toward(way.far, far, 1));
  goTo(Math.min(...stops));
}

let [placed, isTravelling] = [-2, false];
/** Says what the book does of where they are, and shows the way back. */
function place(): void {
  const isAway = !atHome();
  foot.empty.hidden = sats.length > 0 || isAway || one() !== undefined;
  const nth = one() || singing() || !foot.empty.hidden ? undefined : saidAt(way.far);
  if (placed !== (nth ?? -1)) says.forEach((words, i) => words.toggleAttribute("data-on", i === nth));
  placed = nth ?? -1;
  if (isTravelling !== way.isTravelling) {
    isTravelling = way.isTravelling;
    foot.travel.toggleAttribute("data-speaking", isTravelling);
    rename(foot.travel, isTravelling ? "Stay here" : "Travel out, and all the way round");
  }
  foot.whole.toggleAttribute("data-bright", isBright(way.far));
  foot.home.hidden = !isAway || one() !== undefined;
  foot.sit.hidden = isAway || one() !== undefined;
  foot.picture.hidden = isAway || !sats.length || one() !== undefined || !less.matches && way.isTravelling;
}

/* ---- What it says ---- */

const one = (): Sat | undefined => chosen ?? gone;
const singing = (): boolean => song !== undefined;
const dateOf = (day: number, how: Intl.DateTimeFormatOptions): string => new Date(day * DAY_MS).toLocaleDateString("en-US", { ...how, timeZone: "UTC" });
const names = JSON.parse(find(document, "[data-names]").textContent) as Record<string, string>;
const capital = (words: string): string => words[0]!.toUpperCase() + words.slice(1);
const said = (sat: Sat): string =>
  `${dateOf(dayOf(sat), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}. ${partOfDay(hourOf(sat))}. ${capital(inExactWords(sat.minutes))}${sat.by && names[sat.by] ? ` with ${names[sat.by]}` : ""}. ${lightAway((Date.now() - sat.at) / 1000)}`;

/** The words of the raga that is heard now, or of none. */
function sayRaga(raga?: string): void {
  for (const words of foot.ragas) words.hidden = words.dataset["raga"] !== raga;
}

function tell(words = ""): void {
  const isOne = one() !== undefined;
  foot.one.hidden = !words && !isOne;
  foot.told.textContent = words || (gone ? "It is out of the sky." : chosen ? said(chosen) : "");
  const isWriting = !foot.write.hidden;
  foot.words.textContent = chosen?.words ?? "";
  foot.words.hidden = isWriting || !chosen?.words;
  for (const deed of [foot.before, foot.next]) deed.hidden = !isOne;
  for (const deed of [foot.pen, foot.away]) deed.hidden = !chosen;
  foot.undo.hidden = !gone;
  foot.travel.hidden = isOne || !heavens;
  foot.hear.hidden = !sats.length || gone !== undefined;
  foot.says.hidden = !foot.one.hidden || singing();
  foot.hear.toggleAttribute("data-speaking", singing());
  rename(foot.hear, singing() ? "Stop" : chosen ? "Hear this sitting" : "Hear this year");
  foot.pen.setAttribute("aria-pressed", String(isWriting));
  rename(foot.pen, isWriting ? "Done" : "Write what came to you");
  if (!singing()) sayRaga();
  place();
  refresh();
}

function choose(sat: Sat | undefined): void {
  stopWriting();
  chosen = sat;
  gone = undefined;
  if (sat) {
    growth = 1;
    if (fresh.delete(sat.at)) drawing.years(years, fresh, brought);
    front = years.findIndex((year) => year.sats.includes(sat));
    const away = fromYear(way.far);
    if (way.isTravelling || away > view.home * 2 || away < view.home / 4) goHome();
  }
  tell();
}

/** From one sitting to the next, whichever year it is in. */
function go(forth: 1 | -1): void {
  if (!sats.length) return;
  const from = one();
  if (!from) return choose(forth > 0 ? sats[0] : sats.at(-1));
  const next = forth > 0 ? sats.find(({ at }) => at > from.at) : sats.findLast(({ at }) => at < from.at);
  if (next) choose(next);
}

function comeTo(year: number): void {
  choose(undefined);
  front = year;
  goHome();
  tell(`${spanOf(years[year]!)}.`);
}

const spanOf = ({ from, days }: SkyYear): string => {
  const [begins, ends] = [from, from + days - 1].map((day) => dateOf(day, { month: "long", year: "numeric" })) as [string, string];
  return begins === ends ? begins : `${begins} to ${ends}`;
};
foot.picture.addEventListener("click", async () => {
  const year = years[front]!;
  const { giveAway, pictureOf } = await import("./picture.ts");
  await giveAway(await pictureOf(year, spanOf(year)), `my-sky-${dateOf(year.from, { year: "numeric" })}.png`);
});

/* ---- What is heard ---- */

function hush(): void {
  singer.stop();
  song = undefined;
}
const singer = new Singer(() => {
  song = undefined;
  tell();
});
foot.hear.addEventListener("click", async () => {
  if (singing()) {
    hush();
    return tell();
  }
  const year = years[front]!;
  const what: Heard = chosen ? { sat: chosen } : { year, whole: songOf(year, [...brought.keys()]) };
  song = what;
  sung = { nth: -1, out: 0 };
  tell();
  if ("sat" in what) sayRaga(ragaOf(what.sat).id);
  try {
    await singer.sing("sat" in what ? phraseOf(what.sat) : what.whole);
  } catch {
    if (song !== what) return;
    song = undefined;
    tell("The instruments need a signal the first time. Try again in a moment.");
  }
});

/* ---- What is kept ---- */

/** Sittings may have come since, from the altar in another tab. */
function lookAgain(): void {
  const known = new Set(sats.map(({ at }) => at));
  sats = kept();
  if (sats.some(({ at }) => !known.has(at) && at !== gone?.at)) goldFor = less.matches ? GOLD_S : 0;
  for (const { at } of sats) if (!known.has(at) && at !== gone?.at) fresh.add(at);
  /* A year's song is of the sittings it had. */
  if (song && "year" in song && sats.length !== known.size) hush();
  tellYears();
  front = Math.min(Math.max(0, front), years.length - 1);
  const before = chosen;
  chosen = before && sats.find((sat) => sat.at === before.at);
}
function change(how: (sats: Sat[]) => Sat[]): void {
  keep("sats", how(kept()));
  lookAgain();
}
addEventListener("storage", ({ key }) => {
  if (key !== null && key !== `${KEPT_UNDER}sats`) return;
  lookAgain();
  tell();
});
addEventListener("pageshow", ({ persisted }) => {
  if (!persisted) return;
  lookAgain();
  tell();
});
/* The graphics card may have been taken away while nobody looked. */
const lookAtCard = regain({ isGone: () => drawing.isGone, mayBeginAgain: () => Boolean(foot.write.hidden) });
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});

function stopWriting(): void {
  foot.write.hidden = true;
  if (drawing.isGone) lookAtCard();
}
foot.pen.addEventListener("click", () => {
  if (!foot.write.hidden) {
    stopWriting();
    return tell();
  }
  foot.write.value = chosen?.words ?? "";
  foot.write.hidden = false;
  tell();
  foot.write.focus();
});
foot.write.addEventListener("input", () => {
  if (!chosen) return;
  const { at } = chosen;
  change((all) => withWords(all, at, foot.write.value));
  refresh();
});
foot.write.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  event.preventDefault();
  stopWriting();
  tell();
  foot.pen.focus();
});
foot.away.addEventListener("click", () => {
  if (!chosen) return;
  const sat = chosen;
  hush();
  stopWriting();
  change((all) => withoutSat(all, sat.at));
  [chosen, gone] = [undefined, sat];
  tell();
  foot.undo.focus({ preventScroll: true });
});
foot.undo.addEventListener("click", () => {
  if (!gone) return;
  const sat = gone;
  change((all) => withSat(all, sat));
  choose(sats.find(({ at }) => at === sat.at));
  foot.away.focus({ preventScroll: true });
});
foot.before.addEventListener("click", () => go(-1));
foot.next.addEventListener("click", () => go(1));
foot.home.addEventListener("click", goHome);
foot.travel.addEventListener("click", travel);

setInterval(() => {
  if (!less.matches || !singer.isSinging) return;
  const before = `${sung.nth} ${sings}`;
  listen();
  if (`${sung.nth} ${sings}` !== before) draw();
}, LISTENS_MS);

const LOOKS_EVERY_MS = 3000;
setInterval(() => {
  const before = recall<unknown[]>("sats", []).length;
  incense.look();
  if (recall<unknown[]>("sats", []).length === before) return;
  lookAgain();
  tell();
}, LOOKS_EVERY_MS);

/* ---- The hand ---- */

function lean(right: number, down: number): void {
  turn = { yaw: (turn.yaw + right) % TURN, pitch: Math.max(-LEANS_MOST, Math.min(LEANS_MOST, turn.pitch + down)) };
}
function whatIs(x: number, y: number): Under {
  /* On paper there is no way in. */
  const what = under({ view, turn: heavens ? turnNow() : { yaw: 0, pitch: 0 }, turned: heavens ? turned : 0, far: heavens ? way.far : ways.home(), front, years }, x, y);
  return what === "middle" && !heavens ? undefined : what;
}

const hands = follow(surface, {
  holds() {
    way.stop();
    pace = { yaw: 0, pitch: 0 };
    place();
  },
  turns(right, down, seconds) {
    lean(right, down);
    pace = { yaw: right / seconds, pitch: down / seconds };
    refresh();
  },
  pinches(before, now) {
    if (!heavens) return;
    way.pinch(before, now);
    place();
    refresh();
  },
  pushes(by) {
    if (!heavens) return;
    if (less.matches) way.goTo(way.far + Math.sign(by) * Math.min(STILL_STEP, Math.abs(by)));
    else way.push(by);
    pace = { yaw: 0, pitch: 0 };
    place();
    refresh();
  },
  touches(x, y) {
    /* Whoever can't wait for it to grow sees all of it. */
    if (growth < 1) return void (growth = 1);
    const what = whatIs(x, y);
    if (what === undefined) return choose(undefined);
    if (what === "middle") {
      choose(undefined);
      return goTo(nextIn(way.far, ways.home(), ways.seated()));
    }
    if ("sat" in what) return choose(what.sat);
    comeTo(what.year);
  },
  finds: (x, y) => whatIs(x, y) !== undefined,
});
addEventListener("keydown", (event) => {
  if ((event.target as Element).closest("textarea") || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "ArrowLeft") go(-1);
  else if (event.key === "ArrowRight") go(1);
  else if (heavens && (event.key === "ArrowUp" || event.key === "ArrowDown")) {
    event.preventDefault();
    const by = event.key === "ArrowDown" ? 1 : -1;
    if (less.matches) way.goTo(way.far + by * STILL_STEP);
    else way.push(by * KEY_PUSH);
    place();
    refresh();
  } else if (event.key === "Escape" && (one() || !atHome())) {
    event.preventDefault();
    if (one()) choose(undefined);
    else goHome();
  }
});

/** The altar leads here with `#at=` and when somebody began to sit, for what came back from that. */
function lookAtAsked(): void {
  const asked = Number(new URLSearchParams(location.hash.slice(1)).get("at"));
  const sat = sats.find(({ at }) => at === asked);
  if (sat) choose(sat);
}

addEventListener("resize", size);
addEventListener("hashchange", lookAtAsked);
size();
tell();
lookAtAsked();
requestAnimationFrame(step);
less.addEventListener("change", () => {
  growth = 1;
  goldFor = GOLD_S;
  way.stop();
  refresh();
});
if (heavens)
  void fetch(GALAXIES)
    .then(async (found) => {
      if (!found.ok) return;
      heavens.galaxies(new Int16Array(await found.arrayBuffer()));
      refresh();
    })
    /* Without a signal there is a sky without them. */
    .catch(() => undefined);

/** For looking at it in a test: where a sitting is in the window now, and the way out and in. */
Object.assign(window, {
  whereIs: (i: number) => {
    const sat = sats[i]!;
    const [x, y, z] = spotOf(years[front]!, sat, 0.5);
    const [c, s] = [Math.cos(turned), Math.sin(turned)];
    return seen(view, { ...turnNow(), away: fromYear(way.far) }, [x * c + y * s, y * c - x * s, z]);
  },
  lookFrom: (away: number) => {
    way.goTo(Math.log(away));
    place();
    refresh();
  },
});
