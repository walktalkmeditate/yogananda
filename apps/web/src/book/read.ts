import { Dusk, NOTE, onItsOwn, sentenceAt, sentenceToSave, timeLeft, unsave, type Saved, type Until } from "@yogananda/core";
import { Behind } from "../chants/behind.ts";
import { Choice, letItClose } from "../controls/choice.ts";
import { rename } from "../icons/names.ts";
import { Incense } from "./incense.ts";
import { type Heard, ListeningRoom } from "../listen/listening-room.ts";
import { DID_NOT_LOAD, firstSay, keepSaves, onSaves, openNote, saves, share, showNoted, showSaved, showSpeaking, toggleSave } from "../line/deeds.ts";
import { LockScreen } from "../line/lock-screen.ts";
import { voice } from "../line/voice.ts";
import { BELL } from "../sound/bell.ts";
import { canKeep, isKept, isOnItsWay, keepChapter, keptAddress, letGo } from "./keeping.ts";
import { noticeTheEnd } from "./finish.ts";
import { behind, finish, keepBehind, keepPlace, keepSpeed, place, speed } from "./kept.ts";
import { fetchPage, leafOf, type Leaf, pageOf as pageAt, turnTo } from "./leaf.ts";
import { letThemChooseTheLook } from "./look.ts";
import { pressAt } from "./pressed.ts";
import { MarginLamp } from "./margin-lamp.ts";
import { markNotes, markOthers } from "./marks.ts";
import { saintOf } from "./saint.ts";

const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const still = matchMedia("(prefers-reduced-motion: reduce)");
const bar = find("[data-bar]");
let leaf = leafOf(find("main"));
const idOf = (sentence: HTMLElement): string => `${leaf.id}.${sentence.id}`;
const wordsOf = (sentence: HTMLElement): string => sentence.textContent!;
const pageOf = (sentence: HTMLElement): string => `${location.pathname}#${sentence.id}`;
const wordsIn = (deed: HTMLElement): HTMLElement => deed.querySelector("[data-words]")!;
const say = (words: string): void => void (find("[data-said]").textContent = words);

/** The sentence the lamp stands by. */
let now = leaf.sentences[0]!;
let lamp = new MarginLamp(leaf, now);
let lightSaint = saintOf(leaf);
/** Whether the reader has done something here yet, or the page may still arrive where its address says. */
let acted = false;

/* ---- The sentence the lamp stands by ---- */

const isInView = (sentence: HTMLElement): boolean => {
  if (listening.isOpen) return true;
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
  lamp.moveTo(now);
  showBar();
  showWhole();
}

function putDown(): void {
  leaveTheRoom();
  if (isListening()) voice.hush();
  now.removeAttribute("data-now");
  bar.hidden = true;
  say("");
}

const saveIt = find<HTMLButtonElement>("[data-save]");
const shareIt = find("[data-share]");
const hearIt = find<HTMLButtonElement>("[data-hear]");
const findIt = find("[data-find]");
const writeIt = find<HTMLButtonElement>("[data-write]");
const toBeSaved = (sentence: HTMLElement) => sentenceToSave({ id: idOf(sentence), text: wordsOf(sentence) }, leaf.from);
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
  hearIt.hidden = !leaf.recording;
  showSpeaking(hearIt, isListening());
  for (const one of bar.querySelectorAll<HTMLElement>("[data-while-speaking]")) {
    one.hidden = !isListening();
    if (one.hidden) one.removeAttribute("open");
  }
  bar.toggleAttribute("data-speaking", isListening());
  showSaved(saveIt, savedWith(now) ?? toBeSaved(now));
  door.hidden = !isListening() || !ListeningRoom.has(leaf.main);
  showAlong();
}

function step(by: number): void {
  acted = true;
  if (isSpeaking()) follow();
  const next = leaf.sentences[leaf.sentences.indexOf(now) + by];
  if (!next) return;
  bring(next);
  remember(next);
  if (!isInView(next)) goTo(next);
  if (isSpeaking()) void speakFrom(next);
  else find("[data-read-out]").textContent = wordsOf(next);
}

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
  const { sentences } = leaf;
  const first = sentences.findIndex((one) => idOf(one) === about.at[0]);
  const onwards = first < 0 ? undefined : sentences.slice(first, first + NOTE.sentences).map(toBeSaved);
  const closed = (words: string) => {
    say(words);
    void showNotes();
  };
  void openNote(about, closed, onwards);
}
writeIt.addEventListener("click", () => write(savedWith(now) ?? toBeSaved(now)));
shareIt.addEventListener("click", async () => say(await share(leaf.from, `${onItsOwn(wordsOf(now))} (${leaf.from})`, pageOf(now))));
findIt.addEventListener("click", () => goTo(now));
find("[data-back]").addEventListener("click", () => step(-1));
find("[data-on]").addEventListener("click", () => step(1));
find("[data-close]").addEventListener("click", putDown);
addEventListener("keydown", (event) => {
  const at = event.target as Element;
  if (bar.hidden || document.querySelector("dialog[open]") || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "Escape") {
    event.preventDefault();
    if (listening.isOpen) leaveTheRoom();
    else putDown();
  }
  if (at instanceof HTMLInputElement) return;
  if (event.key === "ArrowRight") step(1);
  if (event.key === "ArrowLeft") step(-1);
});

const showNotes = (): Promise<void> =>
  markNotes(leaf, (sentence, note) => {
    acted = true;
    bring(sentence);
    if (note) write(note);
  });
const markSaved = (): void => {
  const kept = new Set(saves().flatMap(({ at }) => at));
  for (const sentence of leaf.sentences) sentence.toggleAttribute("data-kept", kept.has(idOf(sentence)));
  void showNotes();
  showBar();
};
onSaves(markSaved);

/* ---- The voice ---- */

/** Whether the voice of this chapter speaks, from the site or from what is kept here. */
const speaksHere = (address: string | undefined): boolean => leaf.recording !== undefined && (address === leaf.recording.address || address === keptAddress(leaf.recording.address));
const isSpeaking = (): boolean => speaksHere(voice.saying);
/** The bell between two chapters is a part of listening too. */
const isListening = (): boolean => isSpeaking() || voice.saying === BELL;
/** Whether this chapter's recording is on this device. */
let isHere = false;

async function speak(seconds: number): Promise<void> {
  acted = true;
  if (!isSpeaking()) say("");
  const { address } = leaf.recording!;
  if (!(await voice.say(isHere ? keptAddress(address) : address, seconds))) return say(DID_NOT_LOAD);
  lockScreen.show(leaf, {
    play: () => void (speaksHere(voice.lately) ? speak(voice.time) : speakFrom(now)),
    pause: () => voice.hush(),
    previoustrack: () => step(-1),
    nexttrack: () => step(1),
    seekto: ({ seekTime }) => seekTime !== undefined && void speak(seekTime),
  });
  tellLockScreen();
}
const speakFrom = (sentence: HTMLElement) => speak(leaf.starts[leaf.sentences.indexOf(sentence)]!);
const lockScreen = new LockScreen();
function tellLockScreen(): void {
  const { seconds } = leaf.recording!;
  lockScreen.now({ isHeard: isListening(), at: isListening() && !isSpeaking() ? seconds : voice.time, long: seconds, speed: voice.speed });
}

hearIt.addEventListener("click", () => {
  if (isListening()) return voice.hush();
  if (!isInView(now)) goTo(now);
  void speakFrom(now);
});
for (const panel of bar.querySelectorAll<HTMLDetailsElement>(".choice")) letItClose(panel);
const speedIs = new Choice(find("[data-choices=speed]"), (times) => {
  keepSpeed(Number(times));
  setSpeed();
  showAlong();
});
function setSpeed(): void {
  voice.speed = Number(speedIs.value);
  if (isListening()) tellLockScreen();
  const shown = find("[data-speed-shown]");
  shown.textContent = speedIs.words;
  rename(shown.closest("summary")!, `How fast: ${speedIs.words}`);
}
speedIs.value = String(speed());
setSpeed();

/** The lamp waits partway, so that is where the voice goes on. After the last sentence there is nothing left to hear. */
const isPartway = (): boolean => now !== leaf.sentences[0] && now !== leaf.sentences.at(-1);
function showWhole(): void {
  const whole = leaf.main.querySelector<HTMLElement>("[data-whole]");
  whole?.toggleAttribute("data-speaking", isListening());
  if (!whole) return;
  wordsIn(whole).textContent = isListening() ? "Stop" : isPartway() ? "Hear on from your lamp" : "Hear the chapter";
  showHowLong(whole);
}
/** Under the words: how long the chapter is, or how much of it is left. */
function showHowLong(whole: HTMLElement): void {
  const { seconds } = leaf.recording!;
  const at = isSpeaking() ? voice.time : isListening() ? seconds : isPartway() ? leaf.starts[leaf.sentences.indexOf(now)]! : 0;
  const words = at > 0 && at < seconds ? chapterLeft(at) : `${Math.round(seconds / 60)} minutes`;
  const shown = whole.querySelector("small")!;
  if (shown.textContent !== words) shown.textContent = words;
}
function hearWhole(): void {
  if (isListening()) return voice.hush();
  const goesOn = isPartway();
  bring(goesOn ? now : leaf.sentences[0]!);
  if (ListeningRoom.has(leaf.main)) enterTheRoom();
  else if (goesOn) goTo(now);
  /* The voice says the chapter's title before its first sentence. */
  void (goesOn ? speakFrom(now) : speak(0));
}

/* The chants behind the voice, for whoever wants them. */
let withChants = behind();
const sung = leaf.main.dataset["chants"];
const chants = sung ? new Behind(sung.split(" "), withChants.at, (at) => keepBehind((withChants = { ...withChants, at }))) : undefined;
function showBehind(): void {
  const { on } = withChants;
  for (const button of document.querySelectorAll("[data-behind]")) button.setAttribute("aria-pressed", String(on));
  if (on && isSpeaking()) chants?.play();
  else chants?.rest();
}
addEventListener("click", ({ target }) => {
  if (!(target as Element).closest("[data-behind]")) return;
  keepBehind((withChants = { ...withChants, on: !withChants.on }));
  showBehind();
});

/* ---- How far along the voice is, and when it stops ---- */

const along = find<HTMLInputElement>("[data-along]");
const [moon, untilIs] = [
  find("[data-opens=until] summary"),
  new Choice(find("[data-choices=until]"), (until) => setDusk(until === "never" || until === "chapter" ? until : Number(until))),
];
let dusk = new Dusk("never");
let heardAt = 0;
/** Whether the voice has stopped for the night, and the page is dark until it is touched. */
let isNight = false;
/** The page of the next chapter, on its way, or nothing if it didn't come. */
let coming: Promise<Document | undefined> | undefined;
const COMES_BEFORE_S = 60;
const fetchNext = (): Promise<Document | undefined> => fetchPage(leaf.next!).catch(() => undefined);
/** Whether a bell rings that the next chapter waits for. */
let isRinging = false;
/** Whether the reader is moving the line along just now. */
let isMoving = false;
const LET_GO_MS = 200;
/** How soon before the next sentence the voice stops, so that nothing of it is heard. */
const HUSHED_BEFORE_S = 0.6;

/** Seconds of listening until the chapter ends. */
const leftHere = (): number => Math.max(0, leaf.recording!.seconds - voice.time) / voice.speed;

const chapterLeft = (from: number): string => `${timeLeft((leaf.recording!.seconds - from) / voice.speed)} left`.replace(/^l/, "L");

function showAlong(): void {
  if (!isListening()) return;
  const { seconds } = leaf.recording!;
  const at = isMoving ? Number(along.value) : isSpeaking() ? voice.time : seconds;
  along.max = String(Math.round(seconds));
  if (!isMoving) along.value = String(at);
  const left = (seconds - at) / voice.speed;
  const stops = dusk.left(left);
  const words = !isSpeaking() ? (leaf.next ? `Chapter ${leaf.next} follows the bell` : "") : stops < Infinity ? `Stops in ${timeLeft(stops)}` : chapterLeft(at);
  find("[data-left]").textContent = words;
  along.setAttribute("aria-valuetext", words);
}
const incense = new Incense(along.parentElement!, along);
along.addEventListener("input", () => {
  isMoving = true;
  showAlong();
});
/* A line that is let go where it was taken says nothing about it. */
for (const over of ["pointerup", "pointercancel", "blur"]) along.addEventListener(over, () => setTimeout(() => (isMoving = false), LET_GO_MS));
along.addEventListener("change", () => {
  isMoving = false;
  const sentence = leaf.sentences[Math.max(0, sentenceAt(leaf.starts, Number(along.value)))]!;
  if (!isInView(sentence)) goTo(sentence);
  void speak(Number(along.value));
});

function setDusk(until: Until): void {
  dusk = new Dusk(until);
  untilIs.value = String(until);
  moon.toggleAttribute("data-speaking", until !== "never");
  rename(moon, until === "never" ? "When to stop" : `Stops ${untilIs.words.toLowerCase()}`);
  showDusk();
  showAlong();
}

/** The lamp goes down before the voice stops, and the page with it. */
const lowered = (): number => (isNight ? 1 : isSpeaking() ? dusk.lowered(leftHere()) : 0);
function showDusk(): void {
  document.documentElement.toggleAttribute("data-night", isNight);
  document.documentElement.style.setProperty("--dusk", String(lowered()));
  voice.loud = isNight ? 1 : 1 - 0.65 * lowered();
}
function sleep(): void {
  isNight = true;
  leaveTheRoom();
  voice.hush();
  setDusk("never");
}
function wake(): void {
  if (!isNight) return;
  isNight = false;
  showDusk();
}
/* The dark lies over everything on the page, so the touch that ends it does nothing else. */
for (const stir of ["click", "keydown"]) addEventListener(stir, wake);

voice.onChange(() => {
  heardAt = performance.now();
  if (isSpeaking()) {
    wake();
    isRinging = false;
  } else showDusk();
  showBehind();
  showWhole();
  if (leaf.recording) tellLockScreen();
  listening.stayAwake(isListening());
  if (isRinging && !isListening()) {
    isRinging = false;
    /* The next chapter comes without the bell too, if that didn't load, but not when it was hushed. */
    if (voice.finished || voice.broken) return void goOn();
  } else if (voice.finished && speaksHere(voice.lately)) end();
  if (!isListening()) say(voice.broken && voice.lately !== BELL ? DID_NOT_LOAD : isNight ? "Your lamp waits here." : "");
  showBar();
});
/* A page behind a locked screen isn't drawn, but the voice goes on, and the lamp with it. */
voice.onMove(() => {
  if (!isSpeaking()) return;
  follow();
  dusk.listen(Math.min(5, (performance.now() - heardAt) / 1000));
  heardAt = performance.now();
  if (leaf.next && leftHere() < COMES_BEFORE_S) coming ??= fetchNext();
  const isBetween = sentenceAt(leaf.starts, voice.time + HUSHED_BEFORE_S * voice.speed) > sentenceAt(leaf.starts, voice.time);
  if (dusk.isOver && isBetween) return sleep();
  showDusk();
  showAlong();
});

/** The chapter is over: its saint's lamp is lit, a bell rings, and then comes the next one. */
function end(): void {
  follow();
  finish(leaf.number);
  lightSaint();
  if (dusk.until === "chapter" || dusk.isOver) return sleep();
  if (leaf.next) coming ??= fetchNext();
  isRinging = true;
  void voice.say(BELL);
}

async function goOn(): Promise<void> {
  showBar();
  if (!leaf.next) return leaveTheRoom();
  const page = (await coming) ?? (await fetchNext());
  coming = undefined;
  if (!page) {
    leaveTheRoom();
    return say(DID_NOT_LOAD);
  }
  lamp.discard();
  await open(turnTo(leaf, page));
  if (listening.isOpen && ListeningRoom.has(leaf.main)) enterTheRoom();
  else leaveTheRoom();
  bring(now);
  remember(now);
  await speak(0);
}

/** Moves the lamp on as the voice does. The page goes with it, unless the reader has looked away. */
function follow(): void {
  const spoken = leaf.sentences[sentenceAt(leaf.starts, voice.time)];
  if (!spoken || spoken === now) return;
  const watching = isInView(now);
  bring(spoken);
  remember(spoken);
  const { top, bottom } = spoken.getBoundingClientRect();
  if (watching && (top < 60 || bottom > innerHeight * 0.72)) goTo(spoken);
}

/* ---- The listening room ---- */

const door = find<HTMLButtonElement>("[data-door]");
/** While the bell rings, the chapter is over there too. */
const heard: Heard = {
  get time() {
    return isRinging ? leaf.recording!.seconds + voice.time : voice.time;
  },
  get level() {
    return voice.level;
  },
};
const listening = new ListeningRoom(find("[data-room]"), heard, lowered);
/** What is seen there now: a sentence, the chapter's title before the first one, or nothing after the last. */
let shownThere: HTMLElement | "title" | "nothing" = "nothing";

function sayThere(): void {
  if (!listening.isOpen) return;
  const next = isRinging ? "nothing" : isPartway() || voice.time >= leaf.starts[0]! ? now : "title";
  if (next === shownThere) return;
  shownThere = next;
  if (next === "nothing") return listening.say();
  if (next === "title") {
    const number = document.createElement("small");
    number.textContent = `Chapter ${leaf.number}`;
    return listening.say(number, leaf.title);
  }
  const words = next.cloneNode(true) as HTMLElement;
  for (const mark of words.querySelectorAll("[data-note], [data-others]")) mark.remove();
  listening.say(...words.childNodes);
}
function enterTheRoom(): void {
  listening.open(leaf.main);
  rename(door, "Back to the page");
  door.setAttribute("data-inside", "");
  listening.stayAwake(isListening());
  sayThere();
  hearIt.focus({ preventScroll: true });
}
function leaveTheRoom(): void {
  if (!listening.isOpen) return;
  listening.close();
  shownThere = "nothing";
  rename(door, "See the place");
  door.removeAttribute("data-inside");
  goTo(now);
}
door.addEventListener("click", () => (listening.isOpen ? leaveTheRoom() : enterTheRoom()));

/* ---- A chapter for when there is no signal ---- */

const SURE_WITHIN_MS = 6000;
async function letThemKeep({ main, recording, number }: Leaf): Promise<void> {
  const button = main.querySelector<HTMLButtonElement>("[data-keep]");
  isHere = false;
  if (!button || !recording || !canKeep()) return;
  const words = wordsIn(button);
  const offer = words.textContent!;
  let askedAt = -Infinity;
  let kept = false;
  const show = (): void => {
    words.textContent = kept ? "Kept on this device" : offer;
    words.removeAttribute("style");
    button.setAttribute("aria-pressed", String(kept));
  };
  /** The voice may have turned to another chapter by the time this one is kept. */
  const tell = (now: boolean): void => {
    kept = now;
    if (leaf.recording === recording) isHere = now;
    show();
  };
  button.hidden = false;
  button.addEventListener("click", async () => {
    if (button.ariaDisabled === "true") return;
    if (kept) {
      if (performance.now() - askedAt > SURE_WITHIN_MS) {
        askedAt = performance.now();
        words.textContent = "Press again to let it go";
        setTimeout(show, SURE_WITHIN_MS);
        return;
      }
      await letGo(recording.address);
      return tell(false);
    }
    button.ariaDisabled = "true";
    try {
      await keepChapter(recording, pageAt(number), ListeningRoom.filesOf(main), (share) => {
        words.textContent = `Keeping it, ${Math.round(share * 100)}%`;
        words.style.setProperty("--burns", `${share * 100}%`);
      });
      tell(true);
    } catch {
      words.textContent = "It couldn’t be kept. Try again.";
      words.removeAttribute("style");
    }
    button.ariaDisabled = "false";
  });
  tell(await isKept(recording));
  if (!kept && (await isOnItsWay(recording))) button.click();
}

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
      if (withLamp || isListening() || performance.now() - cameAt < READING_AFTER_MS) return;
      const top = leaf.sentences.find((sentence) => sentence.getBoundingClientRect().top > innerHeight * 0.12);
      if (top) remember(top);
    }, 600);
  },
  { passive: true },
);

function arrive(): void {
  const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const left = place()?.at;
  const lastRead = leaf.sentences.find((sentence) => idOf(sentence) === left);
  const sentence = target?.closest<HTMLElement>(".s");
  if (target instanceof HTMLDetailsElement) {
    target.open = true;
    bring(target.parentElement!.querySelector<HTMLElement>(".s")!, false);
    target.scrollIntoView();
  } else if (sentence) {
    bring(sentence, sentence !== lastRead);
    sentence.scrollIntoView({ block: "start" });
  } else if (lastRead && lastRead !== leaf.sentences[0]) {
    bring(lastRead, false);
    const waits = leaf.main.querySelector<HTMLAnchorElement>("[data-lamp-waits]")!;
    waits.hash = lastRead.id;
    waits.hidden = false;
  }
}

/** Takes up a chapter: the one the page came with, or one that the voice has turned to. */
async function open(next: Leaf): Promise<void> {
  if (next !== leaf) {
    leaf = next;
    now = leaf.sentences[0]!;
    lamp = new MarginLamp(leaf, now);
    lightSaint = saintOf(leaf);
  }
  const { main, text } = leaf;
  text.setAttribute("data-led", "");
  text.addEventListener("click", ({ target }) => {
    const sentence = (target as Element).closest<HTMLElement>(".s");
    if (!sentence || !getSelection()!.isCollapsed) return;
    acted = true;
    if (sentence === now && !bar.hidden && !isListening()) return putDown();
    say("");
    bring(sentence);
    remember(sentence);
    if (isListening()) void speakFrom(sentence);
  });
  main.querySelector("[data-whole]")?.addEventListener("click", hearWhole);
  main.querySelector("[data-choose]")!.addEventListener("click", () => {
    bring(now);
    if (!isInView(now)) goTo(now);
    find("[data-read-out]").textContent = wordsOf(now);
    find("[data-on]").focus();
  });
  showBehind();
  markSaved();
  void markOthers(leaf);
  noticeTheEnd(leaf.number, leaf.sentences);
  await letThemKeep(leaf);
}

/** Where they had stopped before this page was opened. */
const stoppedAt = leaf.sentences.find((sentence) => idOf(sentence) === place()?.at);
letThemChooseTheLook();
if (stoppedAt) pressAt(leaf.text, stoppedAt);
void open(leaf);
if (ListeningRoom.has(leaf.main)) addEventListener("load", () => listening.prepare());
addEventListener("hashchange", arrive);
document.fonts.ready.then(() => acted || arrive());

let drawnAt = performance.now();
const burn = (at: number) => {
  requestAnimationFrame(burn);
  const seconds = Math.min(0.05, (at - drawnAt) / 1000);
  drawnAt = at;
  if (isSpeaking()) follow();
  sayThere();
  lamp.burn(seconds, voice.level, lowered());
  hearIt.style.setProperty("--voice", voice.level.toFixed(2));
  const heard = isMoving ? Number(along.value) : isSpeaking() ? voice.time : Infinity;
  if (leaf.recording) incense.burn(seconds, { at: Math.min(1, heard / leaf.recording.seconds), level: voice.level, isLit: isSpeaking(), lowered: lowered() });
};
requestAnimationFrame(burn);
