import { dayOf, HUB, hourOf, inExactWords, isSat, nearestArc, partOfDay, reachOf, type Sat, type SkyYear, turnedAt, turnedFor, withoutSat, withSat, withWords, yearsOf } from "@yogananda/core";
import { incenseHere } from "../altar/incense.ts";
import { keep, KEPT_UNDER, recall } from "../altar/keep.ts";
import { rename } from "../icons/names.ts";
import { find, less, smooth } from "../place/clock.ts";
import { drawEye, drawGold, drawYear, SHEET } from "./drawn.ts";
import { layOut, placeIn, poseOf, touched, type Turned, type View } from "./view.ts";

const DAY_MS = 86_400_000;
const ROUND = 2 * Math.PI;
/** In radians a second: the sky goes round the star, a good deal faster than the real one. */
const TURNS = 0.0035;
/** How far a finger has to go until it turns the sky, and how near it has to come to an arc, in pixels. */
const [SLIDES_PX, FINDS_PX] = [6, 24];
/** How far a pixel turns it, and how far it can be leaned. */
const [SPINS, LEANS, LEANS_MOST] = [0.005, 0.006, 1.25];
/** In seconds: how long a sky takes to grow when it is opened, when its star is touched, and when a year comes near. */
const GROWS = { opened: 2.6, least: 4, most: 14, yearIn: 14 };
const [COMES_S, GOLD_S] = [1.6, 2.4];
/** A year that is small needs no more than this much of its sheet. */
const SMALL = 0.5;
const DIM_STARS = 420;

const canvas = find<HTMLCanvasElement>(document, "[data-sky]");
const pen = canvas.getContext("2d")!;
const foot = {
  one: find(document, "[data-one]"),
  told: find(document, "[data-told]"),
  words: find(document, "[data-words]"),
  write: find<HTMLTextAreaElement>(document, "[data-write]"),
  none: find(document, "[data-none]"),
  deeds: find(document, "[data-deeds]"),
  pen: find(document, "[data-pen]"),
  away: find(document, "[data-away]"),
  undo: find(document, "[data-undo]"),
  before: find(document, "[data-before]"),
  next: find(document, "[data-next]"),
  picture: find<HTMLButtonElement>(document, "[data-picture]"),
  empty: find(document, "[data-empty]"),
  source: find(document, "[data-source]"),
};

const kept = (): Sat[] => recall<unknown[]>("sats", []).filter(isSat);
/* A stick may have burned down since the altar was last open, or does while somebody is here. */
const incense = incenseHere();
incense.look();
let sats = kept();
let years: SkyYear[] = [];
const tellYears = (): void => void (years = yearsOf(sats, Date.now(), -new Date().getTimezoneOffset()));
tellYears();
/** What has come since somebody last looked. They see it arrive. */
const seenUntil = recall<number>("sky-seen", sats.at(-2)?.at ?? 0);
const fresh = new Set(sats.map(({ at }) => at).filter((at) => at > seenUntil));
if (sats.length) keep("sky-seen", Math.max(seenUntil, sats.at(-1)!.at));

let view: View = layOut(innerWidth, innerHeight);
let sharp = 1;
let front = years.length - 1;
let at = front;
let chosen: Sat | undefined;
/** What was just taken out, until something else is touched. */
let gone: Sat | undefined;
let hand = { spin: 0, lean: 0 };
let turned = 0;
let growth: { along: number; takes: number } | undefined = less.matches || !years.length ? undefined : { along: 0, takes: GROWS.opened };
let goldFor = less.matches ? GOLD_S : 0;
const stars = Array.from({ length: DIM_STARS }, (_, i) => [Math.sqrt((i * 0.754877666) % 1), ((i * 0.569840296) % 1) * ROUND, ((i * 0.3819660113) % 1)] as const);

/* ---- Drawing ---- */

const sheets = new Map<number, { key: string; sheet: HTMLCanvasElement }>();
/** One year on a sheet of its own. It is drawn again only when something in it has changed. */
function sheetOf(i: number, days: number, isFront: boolean): HTMLCanvasElement {
  const year = years[i]!;
  const edge = view.edge * (isFront ? 1 : SMALL);
  const key = [year.from, days, edge, sharp, year.sats.map(({ at, minutes, words }) => `${at} ${minutes} ${words ? 1 : 0}`).join()].join("|");
  const before = sheets.get(i);
  if (before?.key === key) return before.sheet;
  const sheet = before?.sheet ?? document.createElement("canvas");
  const size = Math.ceil(edge * 2 * SHEET * sharp);
  sheet.width = sheet.height = size;
  const on = sheet.getContext("2d")!;
  on.setTransform(sharp, 0, 0, sharp, size / 2, size / 2);
  drawYear(on, { ...year, days, sats: days < year.days ? year.sats.filter((sat) => dayOf(sat) - year.from < days) : year.sats }, edge);
  sheets.set(i, { key, sheet });
  return sheet;
}

/** How many days of the year in front are there yet, while it grows. */
const grown = (): number => {
  const { days } = years[front]!;
  return growth ? Math.max(1, Math.round(days * smooth(growth.along))) : days;
};

function drawOne(i: number, isWide: boolean): void {
  const pose = poseOf(i - at, isWide);
  if (pose.shown <= 0) return;
  const isFront = i === front;
  const near = (pose.size - 0.25) / 0.75;
  const { edge } = view;
  pen.save();
  pen.translate(view.x + pose.x * edge, view.y + pose.y * edge);
  pen.rotate(pose.turn + hand.spin * Math.max(0, near));
  pen.scale(pose.size, pose.size * pose.flat * (near > 0 ? Math.cos(hand.lean * near) : 1));
  pen.rotate(turned * (isFront ? 1 : 2));
  pen.globalAlpha = pose.shown;
  pen.globalCompositeOperation = "lighter";
  const reach = edge * SHEET;
  const sheet = sheetOf(i, isFront ? grown() : years[i]!.days, isFront);
  pen.drawImage(sheet, -reach, -reach, reach * 2, reach * 2);
  const far = Math.min(1, 1 - near);
  if (far > 0.3) {
    /* From far away the light runs together. */
    pen.globalAlpha = pose.shown * (far - 0.3) * 1.2;
    pen.drawImage(sheet, -reach, -reach, reach * 2, reach * 2);
    pen.globalAlpha = pose.shown * far;
    const core = pen.createRadialGradient(0, 0, 0, 0, 0, edge * 0.5);
    core.addColorStop(0, "rgb(255 226 176 / 0.95)");
    core.addColorStop(0.25, "rgb(250 190 120 / 0.4)");
    core.addColorStop(1, "rgb(250 180 110 / 0)");
    pen.fillStyle = core;
    pen.fillRect(-edge / 2, -edge / 2, edge, edge);
  }
  if (isFront && !growth) {
    const year = years[i]!;
    const breath = less.matches ? 1 : 0.82 + 0.18 * Math.sin(performance.now() / 620);
    for (const sat of year.sats) {
      if (sat === chosen) drawGold(pen, year, sat, edge, 1);
      else if (fresh.has(sat.at)) drawGold(pen, year, sat, edge, 0.85 * breath, smooth(Math.min(1, goldFor / GOLD_S)));
    }
  }
  pen.restore();
}

function draw(): void {
  const [wide, high] = [innerWidth, innerHeight];
  pen.setTransform(sharp, 0, 0, sharp, 0, 0);
  pen.globalCompositeOperation = "source-over";
  const dark = pen.createRadialGradient(view.x, view.y, 0, view.x, view.y, view.edge * 1.9);
  dark.addColorStop(0, "#1a1714");
  dark.addColorStop(1, "#0b0a0a");
  pen.fillStyle = dark;
  pen.fillRect(0, 0, wide, high);
  const time = less.matches ? 0 : performance.now() / 1000;
  const far = Math.hypot(wide, high) * 0.62;
  for (const [out, round, bright] of stars) {
    pen.fillStyle = `rgb(236 232 222 / ${(0.12 + 0.5 * bright * bright) * (0.8 + 0.2 * Math.sin(time * 1.4 + bright * 40))})`;
    const size = 0.5 + bright * 0.9;
    pen.fillRect(view.x + Math.cos(round + turned) * out * far, view.y + Math.sin(round + turned) * out * far, size, size);
  }
  const isWide = wide > high;
  for (let i = Math.max(0, Math.floor(at) - 2); i <= Math.min(years.length - 1, Math.ceil(at) + 2); i++) drawOne(i, isWide);
  pen.save();
  pen.translate(view.x, view.y);
  const beat = 1 + 0.03 * Math.sin(time * 0.9);
  pen.scale(beat, beat);
  drawEye(pen, view.edge * HUB * 0.38);
  pen.restore();
}

let drawnAt = performance.now();
function step(now: number): void {
  requestAnimationFrame(step);
  if (less.matches) return;
  const passed = Math.min(0.05, (now - drawnAt) / 1000);
  drawnAt = now;
  turned -= passed * TURNS;
  if (growth) {
    growth.along += passed / growth.takes;
    if (growth.along >= 1) growth = undefined;
  } else goldFor += passed;
  const way = front - at;
  at = Math.abs(way) < 0.002 ? front : at + Math.sign(way) * Math.min(Math.abs(way), (passed / COMES_S) * (0.25 + 2.2 * Math.min(1, Math.abs(way))));
  draw();
}
/** A sky for someone who wants less motion is drawn when something in it has changed. */
const refresh = (): void => {
  if (!less.matches) return;
  at = front;
  draw();
};

function size(): void {
  view = layOut(innerWidth, innerHeight);
  sharp = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * sharp);
  canvas.height = Math.round(innerHeight * sharp);
  draw();
}

/* ---- What it says ---- */

const dateOf = (day: number, how: Intl.DateTimeFormatOptions): string => new Date(day * DAY_MS).toLocaleDateString("en-US", { ...how, timeZone: "UTC" });
const names = JSON.parse(find(document, "[data-names]").textContent) as Record<string, string>;
const capital = (words: string): string => words[0]!.toUpperCase() + words.slice(1);
const said = (sat: Sat): string => `${dateOf(dayOf(sat), { weekday: "long", month: "long", day: "numeric", year: "numeric" })}. ${partOfDay(hourOf(sat))}. ${capital(inExactWords(sat.minutes))}${sat.by && names[sat.by] ? ` with ${names[sat.by]}` : ""}.`;

function tell(words = ""): void {
  const one = chosen ?? gone;
  foot.one.hidden = !words && !one;
  foot.told.textContent = words || (gone ? "It is out of the sky." : chosen ? said(chosen) : "");
  const isWriting = !foot.write.hidden;
  foot.words.textContent = chosen?.words ?? "";
  foot.words.hidden = isWriting || !chosen?.words;
  foot.deeds.hidden = !one;
  foot.none.hidden = one !== undefined;
  foot.picture.hidden = !sats.length;
  for (const deed of [foot.pen, foot.away]) deed.hidden = !chosen;
  foot.undo.hidden = !gone;
  foot.empty.hidden = sats.length > 0 || one !== undefined;
  foot.source.hidden = !sats.length || !foot.one.hidden;
  foot.pen.setAttribute("aria-pressed", String(isWriting));
  rename(foot.pen, isWriting ? "Done" : "Write what came to you");
  refresh();
}

function choose(sat: Sat | undefined): void {
  stopWriting();
  chosen = sat;
  gone = undefined;
  if (sat) {
    growth = undefined;
    fresh.delete(sat.at);
    front = years.findIndex((year) => year.sats.includes(sat));
  }
  tell();
}

/** From one sitting to the next, whichever year it is in. */
function go(way: 1 | -1): void {
  if (!sats.length) return;
  const from = chosen ?? gone;
  if (!from) return choose(way > 0 ? sats[0] : sats.at(-1));
  const next = way > 0 ? sats.find(({ at }) => at > from.at) : sats.findLast(({ at }) => at < from.at);
  if (next) choose(next);
}

function comeTo(year: number): void {
  choose(undefined);
  front = year;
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

/* ---- What is kept ---- */

/** Sittings may have come since, from the altar in another tab. */
function lookAgain(): void {
  const known = new Set(sats.map(({ at }) => at));
  sats = kept();
  if (sats.some(({ at }) => !known.has(at) && at !== gone?.at)) goldFor = less.matches ? GOLD_S : 0;
  for (const { at } of sats) if (!known.has(at) && at !== gone?.at) fresh.add(at);
  tellYears();
  front = Math.max(0, Math.min(front, years.length - 1));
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
/* A phone may have wiped the sheets while nobody looked. */
document.addEventListener("visibilitychange", () => {
  if (document.hidden) return;
  sheets.clear();
  refresh();
});

const stopWriting = (): void => void (foot.write.hidden = true);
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
  const one = chosen;
  stopWriting();
  change((all) => withoutSat(all, one.at));
  [chosen, gone] = [undefined, one];
  tell();
  foot.undo.focus({ preventScroll: true });
});
foot.undo.addEventListener("click", () => {
  if (!gone) return;
  const one = gone;
  change((all) => withSat(all, one));
  choose(sats.find(({ at }) => at === one.at));
  foot.away.focus({ preventScroll: true });
});
foot.before.addEventListener("click", () => go(-1));
foot.next.addEventListener("click", () => go(1));

const LOOKS_EVERY_MS = 3000;
setInterval(() => {
  const before = recall<unknown[]>("sats", []).length;
  incense.look();
  if (recall<unknown[]>("sats", []).length === before) return;
  lookAgain();
  tell();
}, LOOKS_EVERY_MS);

/* ---- The hand ---- */

const turnedNow = (): Turned => ({ ...hand, turned });
type Under = { eye: true } | { year: number } | { sat: Sat } | undefined;
function under(x: number, y: number): Under {
  const { edge } = view;
  if (Math.hypot(x - view.x, y - view.y) < Math.max(FINDS_PX, edge * HUB * 0.5)) return years.length ? { eye: true } : undefined;
  for (let i = Math.max(0, front - 2); i <= Math.min(years.length - 1, front + 2); i++) {
    if (i === front) continue;
    const pose = poseOf(i - front, innerWidth > innerHeight);
    if (Math.hypot(x - view.x - pose.x * edge, y - view.y - pose.y * edge) < Math.max(FINDS_PX, pose.size * edge)) return { year: i };
  }
  const year = years[front];
  if (!year) return undefined;
  const { out, turn } = placeIn(view, turnedNow(), x, y);
  const sat = nearestArc(year, out, turn, FINDS_PX / edge);
  return sat && { sat };
}

let held: { id: number; x: number; y: number; spin: number; lean: number; slides: boolean } | undefined;
canvas.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary) return;
  canvas.setPointerCapture(event.pointerId);
  held = { id: event.pointerId, x: event.clientX, y: event.clientY, ...hand, slides: false };
});
canvas.addEventListener("pointermove", (event) => {
  if (held?.id !== event.pointerId) {
    if (event.pointerType === "mouse") canvas.toggleAttribute("data-over", under(event.clientX, event.clientY) !== undefined);
    return;
  }
  const [right, down] = [event.clientX - held.x, event.clientY - held.y];
  held.slides ||= Math.hypot(right, down) > SLIDES_PX;
  if (!held.slides) return;
  hand = { spin: held.spin - right * SPINS, lean: Math.max(-LEANS_MOST, Math.min(LEANS_MOST, held.lean + down * LEANS)) };
  refresh();
});
canvas.addEventListener("pointercancel", () => (held = undefined));
canvas.addEventListener("pointerup", (event) => {
  if (held?.id !== event.pointerId) return;
  const { slides } = held;
  held = undefined;
  if (slides) return;
  /* Whoever can't wait for it to grow sees all of it. */
  if (growth) return void (growth = undefined);
  const what = under(event.clientX, event.clientY);
  if (!what) return choose(undefined);
  if ("sat" in what) return choose(what.sat);
  if ("year" in what) return comeTo(what.year);
  /* The star in the middle shows how it all came. */
  hand = { spin: 0, lean: 0 };
  choose(undefined);
  if (!less.matches) growth = { along: 0, takes: Math.max(GROWS.least, Math.min(GROWS.most, (years[front]!.days / 365) * GROWS.yearIn)) };
});
addEventListener("keydown", (event) => {
  if ((event.target as Element).closest("textarea")) return;
  if (event.key === "ArrowLeft") go(-1);
  else if (event.key === "ArrowRight") go(1);
  else if (event.key === "Escape" && (chosen ?? gone)) {
    event.preventDefault();
    choose(undefined);
  }
});

addEventListener("resize", size);
size();
tell();
requestAnimationFrame(step);
less.addEventListener("change", () => {
  growth = undefined;
  goldFor = GOLD_S;
  refresh();
});

/** For looking at it in a test: where a sitting is in the window now. */
Object.assign(window, { whereIs: (i: number) => { const sat = sats[i]!; const year = years[front]!; return touched(view, turnedNow(), { out: reachOf(dayOf(sat) - year.from, year.days), turn: turnedAt(sat) + turnedFor(sat.minutes) / 2 }); } });
