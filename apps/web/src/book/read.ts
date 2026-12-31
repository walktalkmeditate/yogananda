import { type Left, NOTE, onItsOwn, sentenceAt, sentenceToSave, unsave, type Saved } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { Behind } from "../chants/behind.ts";
import { LAMP, SmallLamp } from "../lamps/small.ts";
import { DID_NOT_LOAD, firstSay, keepSaves, onSaves, openNote, saves, share, showNoted, showSaved, showSpeaking, toggleSave } from "../line/deeds.ts";
import { flameOf, leftHere } from "../notes/others.ts";
import { drawingOf, PLAIN } from "../notes/signs.ts";
import { voice } from "../line/voice.ts";
import { room } from "../scenes/room.ts";
import { behind, keepBehind, keepPlace, keepSaints, keepSpeed, place, saints, speed } from "./kept.ts";

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const main = find("main");
const text = find("[data-text]");
const bar = find("[data-bar]");
const flame = find<HTMLCanvasElement>("[data-flame]");
const light = find("[data-light-around]");
const sentences = [...text.querySelectorAll<HTMLElement>(".s")];
const { from, id: chapterId, title, voice: recording, chants: sung } = main.dataset as { from: string; id: string; title: string; voice?: string; chants?: string };
const idOf = (sentence: HTMLElement): string => `${chapterId}.${sentence.id}`;
const wordsOf = (sentence: HTMLElement): string => sentence.textContent!;
const pageOf = (sentence: HTMLElement): string => `${location.pathname}#${sentence.id}`;
const say = (words: string): void => void (find("[data-said]").textContent = words);

/** The sentence the lamp stands by. */
let now = sentences[0]!;
/** Whether the reader has done something here yet, or the page may still arrive where its address says. */
let acted = false;

/* ---- The lamp in the margin ---- */

/** How quickly it glides to another sentence, and how far, in window heights, before it is simply there. */
const [GLIDE, FAR] = [5, 1.2];
const margin = () => parseFloat(getComputedStyle(main).paddingLeft);
const size = margin() > 48 ? 1.2 : 0.9;
flame.style.width = `${LAMP.wide * size}px`;
flame.style.height = `${LAMP.high * size}px`;
const lamp = new SmallLamp(flame, size, true);
let [stands, goesTo] = [0, 0];

function footOf(sentence: HTMLElement): number {
  const words = document.createRange();
  words.selectNodeContents(sentence);
  const line = words.getClientRects()[0]!;
  return line.top + line.height * 0.8 - text.getBoundingClientRect().top;
}

function put(): void {
  const across = -Math.min(34, margin() / 2);
  flame.style.transform = `translate(${across - (LAMP.wide * size) / 2}px, ${stands - (LAMP.high - LAMP.foot) * size}px)`;
  light.style.transform = `translate(${across}px, ${stands - 14}px) translate(-50%, -50%)`;
}

function moveLamp(): void {
  goesTo = footOf(now);
  if (still.matches || Math.abs(goesTo - stands) > innerHeight * FAR) {
    stands = goesTo;
    lamp.set(true);
  }
  put();
}
new ResizeObserver(() => {
  stands = footOf(now);
  moveLamp();
}).observe(text);

/* ---- The sentence the lamp stands by ---- */

const isInView = (sentence: HTMLElement): boolean => {
  const { top, bottom } = sentence.getBoundingClientRect();
  return bottom > 60 && top < innerHeight - (bar.hidden ? 0 : bar.offsetHeight);
};
const goTo = (sentence: HTMLElement): void => {
  const top = sentence.getBoundingClientRect().top + scrollY - innerHeight * 0.3;
  scrollTo({ top, behavior: still.matches ? "auto" : "smooth" });
};
const remember = (sentence: HTMLElement): void => keepPlace({ at: idOf(sentence), on: Date.now() });

function bring(sentence: HTMLElement, open = true): void {
  now.removeAttribute("data-now");
  now = sentence;
  if (open) {
    bar.hidden = false;
    now.setAttribute("data-now", "");
  }
  moveLamp();
  showBar();
}

function putDown(): void {
  if (isSpeaking()) voice.hush();
  now.removeAttribute("data-now");
  bar.hidden = true;
  say("");
}

const saveIt = find<HTMLButtonElement>("[data-save]");
const shareIt = find("[data-share]");
const hearIt = find<HTMLButtonElement>("[data-hear]");
const findIt = find("[data-find]");
const speedIs = find<HTMLSelectElement>("[data-speed]");
const writeIt = find<HTMLButtonElement>("[data-write]");
const toBeSaved = (sentence: HTMLElement) => sentenceToSave({ id: idOf(sentence), text: wordsOf(sentence) }, from);
/** What is saved of this sentence: alone, or among others that a note is about. One with a note comes first. */
function savedWith(sentence: HTMLElement): Saved | undefined {
  const all = saves().filter(({ kind, at }) => kind === "sentence" && at.includes(idOf(sentence)));
  return all.find(({ note }) => note) ?? all[0];
}

function showBar(): void {
  if (bar.hidden) return;
  const away = !isInView(now);
  findIt.hidden = !away;
  saveIt.hidden = shareIt.hidden = away;
  showNoted(writeIt, away ? undefined : savedWith(now));
  hearIt.hidden = !recording;
  showSpeaking(hearIt, isSpeaking());
  speedIs.hidden = !isSpeaking();
  for (const one of bar.querySelectorAll<HTMLElement>("[data-while-speaking]")) one.hidden = !isSpeaking();
  bar.toggleAttribute("data-speaking", isSpeaking());
  showSaved(saveIt, savedWith(now) ?? toBeSaved(now));
}

function step(by: number): void {
  acted = true;
  if (isSpeaking()) follow();
  const next = sentences[sentences.indexOf(now) + by];
  if (!next) return;
  bring(next);
  remember(next);
  if (!isInView(next)) goTo(next);
  if (isSpeaking()) void speakFrom(next);
  else find("[data-read-out]").textContent = wordsOf(next);
}

text.addEventListener("click", ({ target }) => {
  const sentence = (target as Element).closest<HTMLElement>(".s");
  if (!sentence || !getSelection()!.isCollapsed) return;
  acted = true;
  if (sentence === now && !bar.hidden && !isSpeaking()) return putDown();
  say("");
  bring(sentence);
  remember(sentence);
  if (isSpeaking()) void speakFrom(sentence);
});
saveIt.addEventListener("click", () => {
  const one = savedWith(now);
  if (!one) return say(toggleSave(toBeSaved(now)));
  const first = firstSay(one);
  if (first) return say(first);
  keepSaves(unsave(saves(), one));
  say(one.at.length > 1 ? "They’re no longer saved." : "It’s no longer saved.");
});
/** A note begins at its first sentence, and can take in the ones after it. */
function write(about: Saved | Omit<Saved, "on">): void {
  const first = sentences.findIndex((one) => idOf(one) === about.at[0]);
  const onwards = first < 0 ? undefined : sentences.slice(first, first + NOTE.sentences).map(toBeSaved);
  const closed = (words: string) => {
    say(words);
    void markNotes();
  };
  void openNote(about, closed, onwards);
}
writeIt.addEventListener("click", () => write(savedWith(now) ?? toBeSaved(now)));
shareIt.addEventListener("click", async () => say(await share(from, `${onItsOwn(wordsOf(now))} (${from})`, pageOf(now))));
findIt.addEventListener("click", () => goTo(now));
find("[data-back]").addEventListener("click", () => step(-1));
find("[data-on]").addEventListener("click", () => step(1));
find("[data-close]").addEventListener("click", putDown);
find("[data-choose]").addEventListener("click", () => {
  bring(now);
  if (!isInView(now)) goTo(now);
  find("[data-read-out]").textContent = wordsOf(now);
  find("[data-on]").focus();
});
addEventListener("keydown", (event) => {
  if (bar.hidden || event.target === speedIs || document.querySelector("dialog[open]") || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "Escape") {
    event.preventDefault();
    putDown();
  }
  if (event.key === "ArrowRight") step(1);
  if (event.key === "ArrowLeft") step(-1);
});

const markSaved = () => {
  const kept = new Set(saves().flatMap(({ at }) => at));
  for (const sentence of sentences) sentence.toggleAttribute("data-kept", kept.has(idOf(sentence)));
  void markNotes();
  showBar();
};

/** The reader's sign stands at the end of the last sentence that a note is about, and opens that note. */
async function markNotes(): Promise<void> {
  const noted = saves().filter(({ kind, note }) => kind === "sentence" && note);
  const wanted = new Set(noted.map(keyOf));
  for (const mark of text.querySelectorAll<HTMLElement>("[data-note]")) if (!wanted.has(mark.dataset["note"]!)) mark.remove();
  for (const one of noted) {
    const sentence = sentences.find((other) => idOf(other) === one.at.at(-1));
    if (!sentence) continue;
    const key = keyOf(one);
    let mark = [...sentence.querySelectorAll<HTMLElement>("[data-note]")].find(({ dataset }) => dataset["note"] === key);
    if (!mark) {
      mark = document.createElement("button");
      mark.className = "mark";
      mark.ariaLabel = "Your note";
      mark.dataset["note"] = key;
      mark.addEventListener("click", (event) => {
        event.stopPropagation();
        acted = true;
        bring(sentence);
        const kept = saves().find((other) => keyOf(other) === key);
        if (kept) write(kept);
      });
      sentence.insertBefore(mark, sentence.querySelector("[data-others]"));
    }
    const sign = one.note!.sign ?? "";
    if (mark.dataset["sign"] === sign) continue;
    const drawing = await drawingOf(sign);
    if (drawing === undefined) mark.innerHTML ||= PLAIN.drawing;
    else {
      mark.innerHTML = drawing;
      mark.dataset["sign"] = sign;
    }
  }
}
const keyOf = ({ at, text: words }: Saved): string => `${at.join()} ${words}`;
onSaves(markSaved);

/** After a sentence that others left something on, there is a small flame. */
async function markOthers(): Promise<void> {
  const ends = new Map<HTMLElement, { about: string; left: Left[] }[]>();
  for (const left of await leftHere({ chapter: main.dataset["chapter"]! })) {
    const about = sentences.filter((sentence) => left[0]!.at.includes(idOf(sentence)));
    const last = about.at(-1);
    if (last) ends.set(last, [...(ends.get(last) ?? []), { about: onItsOwn(about.map(wordsOf).join(" ")), left }]);
  }
  for (const [sentence, places] of ends) sentence.append((await flameOf(places)) ?? "");
}

/* ---- The voice ---- */

const whole = document.querySelector<HTMLElement>("[data-whole]");
const starts = sentences.map((sentence) => Number(sentence.dataset["starts"]));

function isSpeaking(): boolean {
  return recording !== undefined && voice.saying === recording;
}

async function speak(seconds: number): Promise<void> {
  acted = true;
  if (!isSpeaking()) say("");
  if (!(await voice.say(recording!, seconds))) return say(DID_NOT_LOAD);
  if (!("mediaSession" in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({ title, artist: from });
  navigator.mediaSession.setActionHandler("previoustrack", () => step(-1));
  navigator.mediaSession.setActionHandler("nexttrack", () => step(1));
}
const speakFrom = (sentence: HTMLElement) => speak(starts[sentences.indexOf(sentence)]!);

hearIt.addEventListener("click", () => {
  if (isSpeaking()) return voice.hush();
  if (!isInView(now)) goTo(now);
  void speakFrom(now);
});
whole?.addEventListener("click", () => {
  if (isSpeaking()) return voice.hush();
  bring(sentences[0]!);
  void speak(0);
});
speedIs.value = String(speed());
if (!speedIs.value) speedIs.value = "1";
voice.speed = Number(speedIs.value);
speedIs.addEventListener("change", () => {
  voice.speed = Number(speedIs.value);
  keepSpeed(Number(speedIs.value));
});

/* The chants behind the voice, for whoever wants them. */
let withChants = behind();
const chants = sung ? new Behind(sung.split(" "), withChants.at, (at) => keepBehind((withChants = { ...withChants, at }))) : undefined;
const chantButtons = [...document.querySelectorAll<HTMLElement>("[data-behind]")];
const showBehind = (): void => {
  const { on } = withChants;
  for (const button of chantButtons) button.setAttribute("aria-pressed", String(on));
  if (on && isSpeaking()) chants?.play();
  else chants?.rest();
};
for (const button of chantButtons)
  button.addEventListener("click", () => {
    keepBehind((withChants = { ...withChants, on: !withChants.on }));
    showBehind();
  });
showBehind();

voice.onChange(() => {
  showBehind();
  if (whole) whole.textContent = isSpeaking() ? "Stop" : "Hear the chapter";
  if (!isSpeaking()) say(voice.broken ? DID_NOT_LOAD : "");
  if (voice.finished) {
    follow();
    lightSaint();
  }
  showBar();
});
/* A page behind a locked screen isn't drawn, but the voice goes on, and the lamp with it. */
voice.onMove(() => isSpeaking() && follow());

/** Moves the lamp on as the voice does. The page goes with it, unless the reader has looked away. */
function follow(): void {
  const spoken = sentences[sentenceAt(starts, voice.time)];
  if (!spoken || spoken === now) return;
  const watching = isInView(now);
  bring(spoken);
  remember(spoken);
  const { top, bottom } = spoken.getBoundingClientRect();
  if (watching && (top < 60 || bottom > innerHeight * 0.72)) goTo(spoken);
}

/* ---- The saint's lamp, at the end ---- */

const saint = document.querySelector<HTMLElement>("[data-saint]");
const chapter = Number(main.dataset["chapter"]);
const saintLamp = saint && new SmallLamp(find("[data-saint-lamp]"), 3, saints().includes(chapter));

function showSaint(): void {
  if (!saint || !saints().includes(chapter)) return;
  find("[data-saint-words]").textContent = `You lit a lamp for ${saint.dataset["saint"]}.`;
  find("[data-light-saint]").hidden = true;
  find("[data-see-lamps]").hidden = false;
}
function lightSaint(): void {
  if (!saint || saints().includes(chapter)) return;
  keepSaints([...saints(), chapter]);
  saintLamp!.set(true);
  showSaint();
}
document.querySelector("[data-light-saint]")?.addEventListener("click", () => {
  lightSaint();
  find("[data-see-lamps]").focus();
});
showSaint();

/* ---- Text size and page color ---- */

interface Look {
  size: number;
  light: boolean;
}
const [SMALLEST, LARGEST] = [-1, 3];
let look = recall<Look>("reading", { size: 0, light: false });
const lightPage = find("[data-light]");
function setLook(next: Partial<Look>): void {
  look = { ...look, ...next };
  look.size = Math.max(SMALLEST, Math.min(LARGEST, look.size));
  keep("reading", look);
  showLook();
}
function showLook(): void {
  document.documentElement.dataset["size"] = String(look.size);
  document.documentElement.dataset["page"] = look.light ? "light" : "dark";
  lightPage.setAttribute("aria-pressed", String(look.light));
  find<HTMLButtonElement>("[data-smaller]").disabled = look.size === SMALLEST;
  find<HTMLButtonElement>("[data-larger]").disabled = look.size === LARGEST;
}
find("[data-smaller]").addEventListener("click", () => setLook({ size: look.size - 1 }));
find("[data-larger]").addEventListener("click", () => setLook({ size: look.size + 1 }));
lightPage.addEventListener("click", () => setLook({ light: !look.light }));
const panel = find<HTMLDetailsElement>("[data-look]");
addEventListener("pointerdown", ({ target }) => {
  if (!panel.contains(target as Node)) panel.open = false;
});
addEventListener(
  "keydown",
  (event) => {
    if (event.key !== "Escape" || !panel.open) return;
    panel.open = false;
    event.preventDefault();
    event.stopPropagation();
  },
  { capture: true },
);
showLook();

/* ---- Coming to a sentence, and coming back ---- */

/** Someone who only came to see a sentence keeps the place where they were reading. */
const READING_AFTER_MS = 15_000;
const cameAt = performance.now();
let settled = 0;
addEventListener(
  "scroll",
  () => {
    showBar();
    clearTimeout(settled);
    settled = window.setTimeout(() => {
      const withLamp = !bar.hidden && isInView(now);
      if (withLamp || isSpeaking() || performance.now() - cameAt < READING_AFTER_MS) return;
      const top = sentences.find((sentence) => sentence.getBoundingClientRect().top > innerHeight * 0.12);
      if (top) remember(top);
    }, 600);
  },
  { passive: true },
);

const waits = find<HTMLAnchorElement>("[data-lamp-waits]");
function arrive(): void {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const left = place()?.at;
  const lastRead = sentences.find((sentence) => idOf(sentence) === left);
  const sentence = target?.closest<HTMLElement>(".s");
  if (target instanceof HTMLDetailsElement) {
    target.open = true;
    bring(target.parentElement!.querySelector<HTMLElement>(".s")!, false);
    target.scrollIntoView();
  } else if (sentence) {
    bring(sentence, sentence !== lastRead);
    sentence.scrollIntoView({ block: "start" });
  } else if (lastRead && lastRead !== sentences[0]) {
    bring(lastRead, false);
    waits.hash = lastRead.id;
    waits.hidden = false;
  }
}
text.setAttribute("data-led", "");
addEventListener("hashchange", arrive);
document.fonts.ready.then(() => acted || arrive());
markSaved();
void markOthers();

let drawnAt = performance.now();
const burn = (at: number) => {
  requestAnimationFrame(burn);
  const seconds = Math.min(0.05, (at - drawnAt) / 1000);
  drawnAt = at;
  if (isSpeaking()) follow();
  lamp.voiced = voice.level;
  if (still.matches) return;
  const before = stands;
  stands += (goesTo - stands) * (1 - Math.exp(-seconds * GLIDE));
  if (Math.abs(goesTo - stands) < 0.3) stands = goesTo;
  if (seconds) lamp.draft = [0, (before - stands) / seconds / room.high];
  if (stands !== before) put();
  light.style.opacity = String(0.8 + 0.2 * lamp.voiced);
};
requestAnimationFrame(burn);
