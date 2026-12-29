import { asSpoken, backup, merged, placeIn, readBackup, unsave, type Kept, type Saved } from "@yogananda/core";
import { keepPlace, keepSaints, place, saints } from "../book/kept.ts";
import { drawingOf } from "../notes/signs.ts";
import { hearing, isSure, keepSaves, onSaves, openNote, saves, showNoted, WITH_ITS_NOTE } from "./deeds.ts";
import { voice } from "./voice.ts";

const find = <T extends HTMLElement>(selector: string, within: ParentNode = document) => within.querySelector<T>(selector)!;
/** The masters' names, and each day's line as it is now, with its recording. */
const { names, days } = JSON.parse(find("[data-site]").textContent) as { names: Record<string, string>; days: Record<string, { text: string; voice?: string }> };
const list = find("[data-saves]");
const say = (words: string) => (find("[data-said]").textContent = words);

function row(saved: Saved): Node {
  const one = find<HTMLTemplateElement>("[data-one]").content.cloneNode(true) as DocumentFragment;
  find("h2", one).textContent = saved.master ? (names[saved.master] ?? "") : "From the book";
  find("blockquote p", one).textContent = asSpoken(saved);
  find(".from", one).textContent = saved.from;
  /* A day can be given another line after someone saved this one. Then the day no longer opens or says these words. */
  const day = saved.day && days[saved.day]?.text === saved.text ? days[saved.day] : undefined;
  const open = find<HTMLAnchorElement>("[data-open]", one);
  open.hidden = !day;
  open.href = `/day/${saved.day}/`;
  const at = placeIn(saved.at[0] ?? "");
  const read = find<HTMLAnchorElement>("[data-read]", one);
  read.hidden = !at;
  if (at) read.href = `/book/${at.chapter}/#${at.anchor}`;
  hearing(find<HTMLButtonElement>("[data-hear]", one), () => day?.voice, say);
  const { on: _, note, ...words } = saved;
  const write = find<HTMLButtonElement>("[data-write]", one);
  showNoted(write, saved);
  write.addEventListener("click", () => void openNote(words, say));
  if (note) {
    const shown = find("[data-note]", one);
    shown.hidden = false;
    find("p", shown).textContent = note.words;
    const sign = find("[data-sign]", shown);
    void drawingOf(note.sign).then((drawing) => (sign.innerHTML = drawing));
  }
  find("[data-remove]", one).addEventListener("click", () => {
    if (!isSure(saved)) return void say(WITH_ITS_NOTE);
    if (day?.voice && voice.saying === day.voice) voice.hush();
    keepSaves(unsave(saves(), saved));
    say("Removed.");
  });
  return one;
}

function show(): void {
  const all = saves();
  find("[data-none]").hidden = all.length > 0;
  find("[data-kept]").hidden = all.length === 0;
  list.replaceChildren(...all.map(row));
}
onSaves(show);
show();

/* ---- A copy to keep, and one to bring back ---- */

const here = (): Kept => {
  const at = place();
  return { saves: saves(), saints: saints(), ...(at && { place: at }) };
};
const tell = (words: string) => (find("[data-told]").textContent = words);

find("[data-keep-copy]").addEventListener("click", () => {
  const file = document.createElement("a");
  file.href = URL.createObjectURL(new Blob([backup(here(), Date.now())], { type: "application/json" }));
  file.download = `yogananda-app-${new Date().toLocaleDateString("en-CA")}.json`;
  file.click();
  setTimeout(() => URL.revokeObjectURL(file.href), 10_000);
  tell("The copy is with your downloads.");
});

const chooser = find<HTMLInputElement>("[data-bring-back]");
chooser.addEventListener("change", async () => {
  const file = chooser.files?.[0];
  chooser.value = "";
  if (!file) return;
  const back = readBackup(await file.text());
  if (!back) return void tell("That file isn’t a copy from this site. Choose the one you downloaded here.");
  const before = here();
  const all = merged(before, back);
  keepSaves(all.saves);
  keepSaints(all.saints);
  if (all.place) keepPlace(all.place);
  if (JSON.stringify(here()) !== JSON.stringify(all)) return void tell("This browser isn’t letting the site save anything. A private window does that.");
  const [lines, lamps] = [all.saves.length - before.saves.length, all.saints.length - before.saints.length];
  const news = [lines && counted(lines, "saved line"), lamps && counted(lamps, "lamp"), all.place?.at !== before.place?.at && "a later place in the book"].filter(Boolean) as string[];
  tell(news.length ? `Added ${new Intl.ListFormat("en").format(news)}.` : "Everything in that copy was already here.");
});
const counted = (many: number, what: string) => `${many} ${what}${many === 1 ? "" : "s"}`;
