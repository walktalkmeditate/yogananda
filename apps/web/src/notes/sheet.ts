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
let was: Words;
let sign = "";
let waiting = 0;
let closed: (words: string) => void = () => undefined;

const now = (): Words => reach(onward.slice(0, many));

/** Keeps the note as it stands. Nothing is lost by closing the sheet, or the page. */
function keepNote(): void {
  clearTimeout(waiting);
  const [one, before] = [now(), noteOn(saves(), was)];
  const words = tidy(typed.value);
  const isSame = words === (before?.words ?? "") && (!words || sign === (before?.sign ?? "")) && one.text === was.text;
  if (isSame || (!words && !before)) return;
  keepSaves(write(saves(), one, { words, ...(sign && { sign }) }, Date.now(), was));
  if (words && noteOn(saves(), one)?.words !== words) told.textContent = REFUSED;
  was = one;
  away.hidden = !words;
}

function showWords(): void {
  about.textContent = asSpoken(now());
  more.hidden = many >= onward.length;
  fewer.hidden = many <= 1;
}

function choose(all: Signed[], id: string): void {
  sign = id;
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
  choose(all, chosen.value);
  const bead = chosen.parentElement!;
  mala.scrollLeft = bead.offsetLeft - (mala.clientWidth - bead.offsetWidth) / 2;
}

mala.addEventListener("change", async ({ target }) => {
  const input = target as HTMLInputElement;
  choose(await signs(), input.value);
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
/* A touch outside it is a way to be done. */
sheet.addEventListener("pointerdown", (event) => event.target === sheet && sheet.close());
sheet.addEventListener("close", () => {
  if (sheet.returnValue !== "removed") keepNote();
  const note = noteOn(saves(), was);
  closed(sheet.returnValue === "removed" ? "The note is removed. The words are still saved." : note ? "Your note is on this device. Only you can see it." : "");
});
addEventListener("pagehide", () => sheet.open && keepNote());

/**
 * Opens the note on these words, or a new one. In the book, `after` are the sentences that follow, which it can take in.
 * `say` hears what to tell the reader once it is closed.
 */
export function openNote(one: Words, say: (words: string) => void, after: Words[] = [], taken = 1): void {
  onward = [one, ...after].slice(0, NOTE.sentences);
  many = taken;
  was = now();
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
