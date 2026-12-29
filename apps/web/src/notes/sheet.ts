import { asSpoken, NOTE, noteOn, reach, type Saved, tidy, write } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { keepSaves, REFUSED, saves } from "../line/deeds.ts";
import "./sheet.css";
import type { Signed } from "./signed.ts";
import { signs } from "./signs.ts";

type Words = Omit<Saved, "on">;

const KEEPS_AFTER_MS = 500;
/** The count of letters is only shown to someone who is near the end of them. */
const NEARLY_FULL = 60;

const sheet = document.createElement("dialog");
sheet.className = "note-sheet";
sheet.setAttribute("aria-label", "Your note");
sheet.innerHTML = `
  <form method="dialog">
    <blockquote data-about tabindex="-1"></blockquote>
    <p class="reach"><button type="button" data-more>Take in the next sentence</button><button type="button" data-fewer>Leave out the last one</button></p>
    <label for="note-words">What it means to you</label>
    <textarea id="note-words" rows="5" maxlength="${NOTE.longest}"></textarea>
    <p class="told" role="status" data-told></p>
    <fieldset>
      <legend>A sign for it</legend>
      <div class="mala" data-mala></div>
      <p class="sign" aria-live="polite"><strong data-sign></strong> <span data-story></span></p>
    </fieldset>
    <p class="ends"><button value="done">Done</button><button type="button" data-away>Remove the note</button></p>
  </form>`;
document.body.append(sheet);

const find = <T extends HTMLElement>(selector: string) => sheet.querySelector<T>(selector)!;
const [about, typed, mala, told, more, fewer, away] = [find("[data-about]"), find<HTMLTextAreaElement>("textarea"), find("[data-mala]"), find("[data-told]"), find("[data-more]"), find("[data-fewer]"), find("[data-away]")];

/** The sentences the note could be about, and how many of them it is. */
let onward: Words[] = [];
let many = 1;
/** The words the note is kept with, and how many sentences those are. */
let was: Words;
let taken = 1;
let sign = "";
let waiting = 0;
let closed: (words: string) => void = () => undefined;

/** Words that are already saved stay as they were saved, even if the page has mended them since. */
const now = (): Words => (many === taken ? was : reach(onward.slice(0, many)));

/** Keeps the note as it stands, and says whether it is kept. Nothing is lost by closing the sheet, or the page. */
function keepNote(): boolean {
  clearTimeout(waiting);
  const [one, before] = [now(), noteOn(saves(), was)];
  const words = tidy(typed.value);
  const isSame = words === (before?.words ?? "") && (!words || sign === (before?.sign ?? "")) && one.text === was.text;
  if (isSame || (!words && !before)) return true;
  keepSaves(write(saves(), one, { words, ...(sign && { sign }) }, Date.now(), was));
  const kept = noteOn(saves(), one);
  if ((kept?.words ?? "") !== words || (words && (kept?.sign ?? "") !== sign)) {
    told.textContent = REFUSED;
    return false;
  }
  [was, taken] = [one, many];
  away.hidden = !words;
  return true;
}

function showWords(): void {
  about.textContent = asSpoken(now());
  more.hidden = many >= onward.length;
  fewer.hidden = many <= 1 || onward.length <= 1;
}

function tellOf(all: Signed[], id: string): void {
  const { name, story } = all.find((one) => one.id === id) ?? all[0]!;
  find("[data-sign]").textContent = name;
  find("[data-story]").textContent = story;
}

/** The signs are the beads of a mala, turned with a finger. */
async function string(): Promise<void> {
  const all = await signs();
  if (mala.childElementCount !== all.length) {
    mala.replaceChildren(
      ...all.map(({ id, name, drawing }) => {
        const bead = document.createElement("label");
        bead.innerHTML = `<input type="radio" name="sign"><span aria-hidden="true">${drawing}</span>`;
        const input = bead.querySelector("input")!;
        input.value = id;
        input.setAttribute("aria-label", name);
        return bead;
      }),
    );
  }
  const chosen = [...mala.querySelectorAll("input")].find(({ value }) => value === sign) ?? mala.querySelector("input")!;
  chosen.checked = true;
  tellOf(all, chosen.value);
  const bead = chosen.parentElement!;
  mala.scrollLeft = bead.offsetLeft - (mala.clientWidth - bead.offsetWidth) / 2;
}

mala.addEventListener("change", async ({ target }) => {
  const input = target as HTMLInputElement;
  sign = input.value;
  tellOf(await signs(), sign);
  keep("sign", input.value);
  input.parentElement!.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", inline: "center", block: "nearest" });
  keepNote();
});
typed.addEventListener("input", () => {
  const left = NOTE.longest - typed.value.length;
  told.textContent = left > NEARLY_FULL ? "" : left ? `Room for ${left} more letters.` : "That’s as long as a note can be.";
  clearTimeout(waiting);
  waiting = window.setTimeout(keepNote, KEEPS_AFTER_MS);
});
for (const [button, by] of [[more, 1], [fewer, -1]] as const) {
  button.addEventListener("click", () => {
    const other = reach(onward.slice(0, many + by));
    if (noteOn(saves(), other) && noteOn(saves(), was)) return void (told.textContent = "Those sentences have a note of their own.");
    many += by;
    showWords();
    keepNote();
  });
}
away.addEventListener("click", () => {
  typed.value = "";
  keepNote();
  sheet.close("removed");
});
/* A touch that begins and ends outside it is a way to be done, and nothing under it is touched. */
const isOutside = ({ target, clientX: x, clientY: y }: MouseEvent) => {
  const { left, right, top, bottom } = sheet.getBoundingClientRect();
  return target === sheet && (x < left || x > right || y < top || y > bottom);
};
let beganOutside = false;
sheet.addEventListener("pointerdown", (event) => (beganOutside = isOutside(event)));
sheet.addEventListener("click", (event) => beganOutside && isOutside(event) && sheet.close());
sheet.addEventListener("close", () => {
  if (sheet.returnValue === "removed") return closed("The note is removed. The words are still saved.");
  const isKept = keepNote();
  closed(!isKept ? REFUSED : noteOn(saves(), was) ? "Your note is on this device. Only you can see it." : "");
});
addEventListener("pagehide", () => sheet.open && keepNote());

/**
 * Opens the note on these words, or a new one. Words that are saved are given as they were saved. In the book,
 * `onwards` are the sentences from the first of them on, which the note can take in. `say` hears what to
 * tell the reader once it is closed.
 */
export function openNote(words: Words, say: (words: string) => void, onwards: Words[] = [words]): void {
  onward = onwards.slice(0, NOTE.sentences);
  [was, many, taken] = [words, words.at.length, words.at.length];
  closed = say;
  const note = noteOn(saves(), was);
  typed.value = note?.words ?? "";
  sign = note ? (note.sign ?? "") : recall("sign", "");
  told.textContent = "";
  away.hidden = !note;
  sheet.returnValue = "";
  showWords();
  sheet.showModal();
  /* A note is opened to be read first. A new one is opened to be written. */
  (note ? about : typed).focus();
  void string();
}
