import { asSpoken, backup, type Copied, isCopyDue, type Kept, merged, placeIn, readBackup, type Sat, type Saved, type Settings, SETTINGS, settingsIn, unsave } from "@yogananda/core";
import { incenseHere } from "../altar/incense.ts";
import { keep, recall } from "../altar/keep.ts";
import { finished, keepFinished, keepPlace, keepSaints, place, saints } from "../book/kept.ts";
import { askAfter, became } from "../notes/offering.ts";
import { drawingOf, PLAIN } from "../notes/signs.ts";
import { phoneHere } from "../phone/phone.ts";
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
    find("[data-became]", item).textContent = note ? became(note) : "";
    if (note) void drawingOf(note.sign).then((drawing) => (find("[data-sign]", shown).innerHTML = drawing ?? PLAIN.drawing));
  };
  show(first);
  return { item, show, gone };
}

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

void askAfter(saves());

/* ---- A copy to keep, and one to bring back ---- */

const incense = incenseHere();
const here = (): Kept => {
  /* A stick may have burned down since the altar was last open. */
  incense.look();
  const at = place();
  return { saves: saves(), saints: saints(), finished: finished(), ...(at && { place: at }), sats: recall<Sat[]>("sats", []), settings: settings() };
};
/** Each is kept in the browser under its own name. */
const settings = (): Settings => settingsIn(Object.fromEntries(SETTINGS.map((name) => [name, recall<unknown>(name, undefined)])));
const keepSettings = (all: Settings): void => {
  for (const name of SETTINGS) if (all[name] !== undefined) keep(name, all[name]);
};
/** From now on, this much is somewhere else too. */
const copied = (): void => {
  keep("copied", { at: Date.now(), saints: saints().length } satisfies Copied);
  showDue();
};
const showDue = (): void => void find("[data-keep-copy]").toggleAttribute("data-due", isCopyDue(here(), recall<Copied | undefined>("copied", undefined), Date.now()));
showDue();
const tell = (words: string) => (find("[data-told]").textContent = words);

/** Says what to tell whoever wanted it, and whether it is kept. */
async function keepCopy(copy: File): Promise<[isKept: boolean, words: string]> {
  const phone = phoneHere();
  if (phone) return phone.save(copy).then((isKept) => [isKept, isKept ? "The copy is kept." : ""], () => [false, "The copy couldn’t be kept. Try again."]);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(copy);
  link.download = copy.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return [true, "The copy is with your downloads."];
}
find("[data-keep-copy]").addEventListener("click", async () => {
  const [isKept, words] = await keepCopy(new File([backup(here(), Date.now())], `yogananda-app-${new Date().toLocaleDateString("en-CA")}.json`, { type: "application/json" }));
  if (isKept) copied();
  tell(words);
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
  keepFinished(all.finished);
  if (all.place) keepPlace(all.place);
  keep("sats", all.sats);
  keepSettings(all.settings);
  void askAfter(all.saves);
  if (JSON.stringify(here()) !== JSON.stringify(all)) return void tell("This browser isn’t letting the site save anything. A private window does that.");
  if ((["saves", "saints", "sats"] as const).every((kind) => all[kind].length === back[kind].length)) copied();
  const [lines, lamps, sittings] = [all.saves.length - before.saves.length, all.saints.length - before.saints.length, all.sats.length - before.sats.length];
  const isSetAnew = JSON.stringify(all.settings) !== JSON.stringify(before.settings);
  const notesBefore = new Set(before.saves.map(({ note }) => JSON.stringify(note)));
  const notes = all.saves.filter(({ note }) => note && !notesBefore.has(JSON.stringify(note))).length;
  const news = [lines && counted(lines, "saved line"), notes && counted(notes, "note"), lamps && counted(lamps, "lamp"), sittings && counted(sittings, "sitting"), isSetAnew && "how you had set things", all.place?.at !== before.place?.at && "a later place in the book"].filter(Boolean) as string[];
  tell(news.length ? `Added ${new Intl.ListFormat("en").format(news)}.` : "Everything in that copy was already here.");
});
const counted = (many: number, what: string) => `${many} ${what}${many === 1 ? "" : "s"}`;
