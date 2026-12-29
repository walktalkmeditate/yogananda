import { asSpoken, isSaved, save, toSave, unsave, type Saved } from "@yogananda/core";
import { keep, KEPT_UNDER, recall } from "../altar/keep.ts";
import { rename } from "../icons/names.ts";
import type { Spoken } from "./spoken.ts";
import { voice } from "./voice.ts";

export const WHOSE_VOICE = "This is an AI model of the site maker’s own voice.";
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

/** Makes a button that reads a recording aloud, and stops it. Call what it returns whenever the recording changes. */
export function hearing(button: HTMLButtonElement, recording: () => string | undefined, say: (words: string) => void): () => void {
  const show = () => {
    const address = recording();
    button.hidden = !address;
    showSpeaking(button, address !== undefined && voice.saying === address);
    if (address && voice.broken && voice.lately === address) say(DID_NOT_LOAD);
  };
  button.addEventListener("click", async () => {
    const address = recording()!;
    if (voice.saying === address) return voice.hush();
    say(WHOSE_VOICE);
    if (!(await voice.say(address))) say(DID_NOT_LOAD);
  });
  voice.onChange(show);
  show();
  return show;
}

/** Saves words, or lets them go if they were saved. What to tell the visitor. */
export function toggleSave(one: Omit<Saved, "on">): string {
  const kept = isSaved(saves(), one);
  keepSaves(kept ? unsave(saves(), one) : save(saves(), one, Date.now()));
  if (isSaved(saves(), one) === kept) return "This browser isn’t letting the site save anything. A private window does that.";
  return kept ? "It’s no longer saved." : "Saved on this device. Only you can see it.";
}

export function showSaved(button: HTMLButtonElement, one: Pick<Saved, "at" | "text">): void {
  const kept = isSaved(saves(), one);
  rename(button, kept ? "Saved" : "Save it");
  button.setAttribute("aria-pressed", String(kept));
}

/** Lets a visitor hear, save and share the line shown here. Call what it returns whenever the line changes. */
export function attend(within: ParentNode, line: () => Spoken, say: (words: string) => void): () => void {
  const button = (deed: string) => within.querySelector<HTMLButtonElement>(`[data-${deed}]`)!;
  const [saveIt, shareIt] = [button("save"), button("share")];
  const showHearing = hearing(button("hear"), () => line().voice, say);
  const show = () => {
    showHearing();
    showSaved(saveIt, line());
  };
  saveIt.addEventListener("click", () => say(toggleSave(toSave(line(), line().from))));
  shareIt.addEventListener("click", async () => {
    const one = line();
    say(await share(one.who, `${asSpoken(one)} ${one.who}`, `/day/${one.day}/`));
  });
  onSaves(show);
  show();
  return show;
}
