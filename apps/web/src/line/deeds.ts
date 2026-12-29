import { asSpoken, isSaved, noteOn, save, toSave, unsave, type Saved } from "@yogananda/core";
import { keep, KEPT_UNDER, recall } from "../altar/keep.ts";
import { rename } from "../icons/names.ts";
import type { Spoken } from "./spoken.ts";
import { voice } from "./voice.ts";

export const REFUSED = "This browser isn’t letting the site save anything. A private window does that.";
export const DID_NOT_LOAD = "The recording didn’t load. Check your connection and try again.";

export const saves = (): Saved[] => recall<Saved[]>("saves", []);

/** One line can be shown in two places on a page, and each has to know when it is saved. */
const watchers = new Set<() => void>();
export function onSaves(watcher: () => void): void {
  watchers.add(watcher);
}
export function keepSaves(all: Saved[]): void {
  keep("saves", all);
  watchers.forEach((watcher) => watcher());
}
addEventListener("pageshow", () => watchers.forEach((watcher) => watcher()));
addEventListener("storage", ({ key }) => {
  if (key === null || key === `${KEPT_UNDER}saves`) watchers.forEach((watcher) => watcher());
});

/** Offers words and the page they are on to whatever the visitor shares with. What to tell them afterward. */
export async function share(title: string, text: string, page: string): Promise<string> {
  const url = new URL(page, location.origin).href;
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return "";
    } catch (why) {
      if ((why as Error).name === "AbortError") return "";
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "The link is copied.";
  } catch {
    return `Here is the link: ${url}`;
  }
}

export function showSpeaking(button: HTMLButtonElement, speaking: boolean): void {
  rename(button, speaking ? "Stop" : "Hear it");
  button.toggleAttribute("data-speaking", speaking);
}

/** Makes a button that reads a recording aloud, and stops it, until it is `gone`. Call what it returns whenever the recording changes. */
export function hearing(button: HTMLButtonElement, recording: () => string | undefined, say: (words: string) => void, gone?: AbortSignal): () => void {
  const show = () => {
    const address = recording();
    button.hidden = !address;
    showSpeaking(button, address !== undefined && voice.saying === address);
    if (address && voice.broken && voice.lately === address) say(DID_NOT_LOAD);
  };
  button.addEventListener("click", async () => {
    const address = recording()!;
    if (voice.saying === address) return voice.hush();
    say("");
    if (!(await voice.say(address))) say(DID_NOT_LOAD);
  });
  const forget = voice.onChange(show);
  gone?.addEventListener("abort", forget);
  show();
  return show;
}

/** Letting go of words that have a note takes two presses, this close together. */
const SURE_WITHIN_MS = 6000;
let askedAbout = { text: "", at: -Infinity };

/** Whether to let go of words along with their note, or to say first what would go. */
export function isSure({ note, text }: Pick<Saved, "note" | "text">): boolean {
  const now = performance.now();
  if (!note || (askedAbout.text === text && now - askedAbout.at < SURE_WITHIN_MS)) return true;
  askedAbout = { text, at: now };
  return false;
}
export const WITH_ITS_NOTE = "Your note would go with it. Press again to let go of both.";

/** Saves words, or lets them go if they were saved. What to tell the visitor. */
export function toggleSave(one: Omit<Saved, "on">): string {
  const kept = isSaved(saves(), one);
  if (kept && !isSure({ ...one, note: noteOn(saves(), one) })) return WITH_ITS_NOTE;
  keepSaves(kept ? unsave(saves(), one) : save(saves(), one, Date.now()));
  if (isSaved(saves(), one) === kept) return REFUSED;
  return kept ? "It’s no longer saved." : "Saved on this device. You can write what it means to you.";
}

/** The pen is there once words are saved, and lit once something is written. */
export function showNoted(button: HTMLButtonElement, saved: Pick<Saved, "note"> | undefined): void {
  button.hidden = !saved;
  button.toggleAttribute("data-noted", saved?.note !== undefined);
  rename(button, saved?.note ? "Your note" : "Write what it means to you");
}

/** Opens a note. What it is written on comes only when it is first asked for. */
export async function openNote(...asked: Parameters<typeof import("../notes/sheet.ts").openNote>): Promise<void> {
  const [, say] = asked;
  try {
    (await import("../notes/sheet.ts")).openNote(...asked);
  } catch {
    say("The note didn’t open. Check your connection and try again.");
  }
}

export function showSaved(button: HTMLButtonElement, one: Pick<Saved, "at" | "text">): void {
  const kept = isSaved(saves(), one);
  rename(button, kept ? "Saved" : "Save it");
  button.setAttribute("aria-pressed", String(kept));
}

/** Lets a visitor hear, save and share the line shown here. Call what it returns whenever the line changes. */
export function attend(within: ParentNode, line: () => Spoken, say: (words: string) => void): () => void {
  const button = (deed: string) => within.querySelector<HTMLButtonElement>(`[data-${deed}]`)!;
  const [saveIt, writeIt, shareIt] = [button("save"), button("write"), button("share")];
  const showHearing = hearing(button("hear"), () => line().voice, say);
  const show = () => {
    showHearing();
    showSaved(saveIt, line());
    showNoted(writeIt, saves().find((one) => isSaved([one], line())));
  };
  saveIt.addEventListener("click", () => say(toggleSave(toSave(line(), line().from))));
  writeIt.addEventListener("click", () => void openNote(toSave(line(), line().from), say));
  shareIt.addEventListener("click", async () => {
    const one = line();
    say(await share(one.who, `${asSpoken(one)} ${one.who}`, `/day/${one.day}/`));
  });
  onSaves(show);
  show();
  return show;
}
