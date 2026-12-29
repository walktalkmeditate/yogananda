import { asSpoken, isSaved, save, toSave, unsave, type Saved } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import type { Spoken } from "./spoken.ts";
import { voice } from "./voice.ts";

const WHOSE_VOICE = "This is an AI model of the site maker’s own voice.";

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
for (const change of ["storage", "pageshow"]) addEventListener(change, () => watchers.forEach((watcher) => watcher()));

const pageOf = (day: string): string => new URL(`/day/${day}/`, location.origin).href;

async function share(line: Spoken): Promise<string> {
  const url = pageOf(line.day);
  if (navigator.share) {
    try {
      await navigator.share({ title: line.who, text: `${asSpoken(line)} ${line.who}`, url });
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

/** Makes a button that reads a recording aloud, and stops it. Call what it returns whenever the recording changes. */
export function hearing(button: HTMLButtonElement, recording: () => string | undefined, say: (words: string) => void): () => void {
  const show = () => {
    const address = recording();
    button.hidden = !address;
    button.textContent = address && voice.saying === address ? "Stop" : "Hear it";
  };
  button.addEventListener("click", async () => {
    const address = recording()!;
    if (voice.saying === address) return voice.hush();
    say(WHOSE_VOICE);
    if (!(await voice.say(address))) say("The recording didn’t load. Check your connection and try again.");
  });
  voice.onChange(show);
  show();
  return show;
}

/** Lets a visitor hear, save and share the line shown here. Call what it returns whenever the line changes. */
export function attend(within: ParentNode, line: () => Spoken, say: (words: string) => void): () => void {
  const button = (deed: string) => within.querySelector<HTMLButtonElement>(`[data-${deed}]`)!;
  const [saveIt, shareIt] = [button("save"), button("share")];
  const showHearing = hearing(button("hear"), () => line().voice, say);
  const show = () => {
    showHearing();
    const kept = isSaved(saves(), line());
    saveIt.textContent = kept ? "Saved" : "Save it";
    saveIt.setAttribute("aria-pressed", String(kept));
  };
  saveIt.addEventListener("click", () => {
    const kept = isSaved(saves(), line());
    keepSaves(kept ? unsave(saves(), line()) : save(saves(), toSave(line(), line().from), Date.now()));
    if (isSaved(saves(), line()) === kept) say("This browser isn’t letting the site save anything. A private window does that.");
    else say(kept ? "It’s no longer saved." : "Saved on this device. Only you can see it.");
  });
  shareIt.addEventListener("click", async () => say(await share(line())));
  onSaves(show);
  show();
  return show;
}
