import { asSpoken, isSaved, save, unsave, type Saved } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import type { Spoken } from "./spoken.ts";
import { voice } from "./voice.ts";

const WHOSE_VOICE = "This is an AI model of the site maker’s own voice.";

export const saves = (): Saved[] => recall<Saved[]>("saves", []);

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

/** Lets a visitor hear, save and share the line shown here. Call what it returns whenever the line changes. */
export function attend(within: ParentNode, line: () => Spoken, say: (words: string) => void): () => void {
  const [hearIt, saveIt, shareIt] = ["hear", "save", "share"].map((deed) => within.querySelector<HTMLButtonElement>(`[data-${deed}]`)!) as [
    HTMLButtonElement,
    HTMLButtonElement,
    HTMLButtonElement,
  ];
  const show = () => {
    const { voice: recording } = line();
    hearIt.hidden = !recording;
    hearIt.textContent = recording && voice.saying === recording ? "Stop" : "Hear it";
    const kept = isSaved(saves(), line());
    saveIt.textContent = kept ? "Saved" : "Save it";
    saveIt.setAttribute("aria-pressed", String(kept));
  };
  hearIt.addEventListener("click", async () => {
    const recording = line().voice!;
    if (voice.saying === recording) return voice.hush();
    say(WHOSE_VOICE);
    if (!(await voice.say(recording))) say("The recording didn’t load. Check your connection and try again.");
  });
  saveIt.addEventListener("click", () => {
    const kept = isSaved(saves(), line());
    const wanted = kept ? unsave(saves(), line()) : save(saves(), line(), line().from, Date.now());
    keep("saves", wanted);
    show();
    if (isSaved(saves(), line()) === kept) say("This browser isn’t letting the site save anything. A private window does that.");
    else say(kept ? "It’s no longer saved." : "Saved on this device. Only you can see it.");
  });
  shareIt.addEventListener("click", async () => say(await share(line())));
  voice.onChange(show);
  addEventListener("storage", show);
  addEventListener("pageshow", show);
  show();
  return show;
}
