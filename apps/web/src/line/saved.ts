import { asSpoken, backup, merged, placeIn, readBackup, unsave, type Kept, type Saved } from "@yogananda/core";
import { keepPlace, keepSaints, place, saints } from "../book/kept.ts";
import { became, type State, statesOf } from "../notes/post.ts";
import { drawingOf, PLAIN } from "../notes/signs.ts";
import { firstSay, hearing, keepSaves, onSaves, openNote, saves, showNoted } from "./deeds.ts";
import { voice } from "./voice.ts";

const find = <T extends HTMLElement>(selector: string, within: ParentNode = document) => within.querySelector<T>(selector)!;
/** The masters' names, and each day's line as it is now, with its recording. */
const { names, days } = JSON.parse(find("[data-site]").textContent) as { names: Record<string, string>; days: Record<string, { text: string; voice?: string }> };
const list = find("[data-saves]");
const say = (words: string) => (find("[data-said]").textContent = words);

interface Row {
  item: HTMLElement;
  /** Shows what is written about it now. */
  show(saved: Saved): void;
  gone: AbortController;
}

function row(first: Saved): Row {
  let saved = first;
  const item = find("li", find<HTMLTemplateElement>("[data-one]").content).cloneNode(true) as HTMLElement;
  const gone = new AbortController();
  find("h2", item).textContent = saved.master ? (names[saved.master] ?? "") : "From the book";
  find("blockquote p", item).textContent = asSpoken(saved);
  find(".from", item).textContent = saved.from;
  /* A day can be given another line after someone saved this one. Then the day no longer opens or says these words. */
  const day = saved.day && days[saved.day]?.text === saved.text ? days[saved.day] : undefined;
  const open = find<HTMLAnchorElement>("[data-open]", item);
  open.hidden = !day;
  open.href = `/day/${saved.day}/`;
  const at = placeIn(saved.at[0] ?? "");
  const read = find<HTMLAnchorElement>("[data-read]", item);
  read.hidden = !at;
  if (at) read.href = `/book/${at.chapter}/#${at.anchor}`;
  hearing(find<HTMLButtonElement>("[data-hear]", item), () => day?.voice, say, gone.signal);
  const write = find<HTMLButtonElement>("[data-write]", item);
  write.addEventListener("click", () => {
    const { on: _, note: __, ...words } = saved;
    void openNote(words, say);
  });
  find("[data-remove]", item).addEventListener("click", () => {
    const first = firstSay(saved);
    if (first) return void say(first);
    if (day?.voice && voice.saying === day.voice) voice.hush();
    keepSaves(unsave(saves(), saved));
    say("Removed.");
  });
  const show = (now: Saved) => {
    saved = now;
    const { note } = now;
    const shown = find("[data-note]", item);
    showNoted(write, now);
    shown.hidden = !note;
    find("p", shown).textContent = note?.words ?? "";
    find("[data-became]", item).textContent = note ? became(note, states.get(note.offered?.key ?? "")) : "";
    if (note) void drawingOf(note.sign).then((drawing) => (find("[data-sign]", shown).innerHTML = drawing ?? PLAIN.drawing));
  };
  show(first);
  return { item, show, gone };
}

/** As many as the site answers for in one go. */
const ASKED_AT_ONCE = 100;
/** What became of each offering, by its key. */
const states = new Map<string, State>();
const keyOf = ({ at, text }: Saved): string => `${at.join()} ${text}`;
const rows = new Map<string, Row>();

/** A row that is still wanted stays where it is, so nobody loses their place in the list by writing in it. */
function show(): void {
  const all = saves();
  const wanted = new Set(all.map(keyOf));
  for (const [key, { item, gone }] of rows) {
    if (wanted.has(key)) continue;
    gone.abort();
    item.remove();
    rows.delete(key);
  }
  all.forEach((saved, i) => {
    const key = keyOf(saved);
    const one = rows.get(key) ?? row(saved);
    rows.set(key, one);
    one.show(saved);
    if (list.children[i] !== one.item) list.insertBefore(one.item, list.children[i] ?? null);
  });
  find("[data-none]").hidden = all.length > 0;
  find("[data-kept]").hidden = all.length === 0;
}
onSaves(show);
show();

/** Asks once what became of what the reader offered. */
async function askAfter(): Promise<void> {
  const keys = saves().flatMap(({ note }) => note?.offered?.key ?? []).slice(0, ASKED_AT_ONCE);
  const answers = keys.length ? await statesOf(keys) : undefined;
  answers?.forEach((state, i) => state && states.set(keys[i]!, state));
  if (answers) show();
}
void askAfter();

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
  const notesBefore = new Set(before.saves.map(({ note }) => JSON.stringify(note)));
  const notes = all.saves.filter(({ note }) => note && !notesBefore.has(JSON.stringify(note))).length;
  const news = [lines && counted(lines, "saved line"), notes && counted(notes, "note"), lamps && counted(lamps, "lamp"), all.place?.at !== before.place?.at && "a later place in the book"].filter(Boolean) as string[];
  tell(news.length ? `Added ${new Intl.ListFormat("en").format(news)}.` : "Everything in that copy was already here.");
});
const counted = (many: number, what: string) => `${many} ${what}${many === 1 ? "" : "s"}`;
