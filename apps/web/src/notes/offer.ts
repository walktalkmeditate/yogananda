import { asSpoken, type Saved } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { leftBy } from "./left.ts";
import { offerNote } from "./offering.ts";
import { closesFromOutside } from "./outside.ts";
import { PersonCheck } from "./person.ts";
import { READS_FIRST } from "./post.ts";

const LONGEST_NAME = 40;

const sheet = document.createElement("dialog");
sheet.className = "note-sheet";
sheet.setAttribute("aria-labelledby", "offer-title");
sheet.innerHTML = `
  <form method="dialog">
    <h2 id="offer-title" tabindex="-1">Others will read it like this</h2>
    <blockquote data-about></blockquote>
    <div data-like-this></div>
    <label for="offer-name">What others can call you</label>
    <input class="field" id="offer-name" maxlength="${LONGEST_NAME}" autocomplete="nickname" aria-describedby="offer-any" required>
    <p id="offer-any" class="quiet">Any name will do.</p>
    <p class="quiet">${READS_FIRST}</p>
    <div data-check></div>
    <p class="told" role="status" data-told></p>
    <p class="ends"><button class="wick" data-give>Offer it</button><button class="wick" type="button" data-not-now>Not now</button></p>
  </form>`;
document.body.append(sheet);
closesFromOutside(sheet);

const find = <T extends HTMLElement>(selector: string) => sheet.querySelector<T>(selector)!;
const [title, about, likeThis, name, told, giveIt] = [find("h2"), find("[data-about]"), find("[data-like-this]"), find<HTMLInputElement>("input"), find("[data-told]"), find<HTMLButtonElement>("[data-give]")];
const nameNow = (): string => name.value.replaceAll(/\s+/g, " ").trim();

let one: Saved;
let check: PersonCheck | undefined;
let isOffered = false;
let done: (isOffered: boolean, sorry: string) => void = () => undefined;

name.addEventListener("input", () => (likeThis.querySelector("[data-name]")!.textContent = nameNow()));
sheet.querySelector("form")!.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (giveIt.disabled) return;
  giveIt.disabled = true;
  told.textContent = "One moment. If a box appears, tick it.";
  keep("name", nameNow());
  const [its, saved, tell] = [check!, one, done];
  const pass = await its.take();
  /* Closed before anything was sent. */
  if (check !== its) return;
  const sorry = pass ? await offerNote(saved, nameNow(), pass) : "The check that you’re a person didn’t load. Check your connection and try again.";
  /* Closed while it was on its way. */
  if (check !== its) return tell(!sorry, sorry);
  giveIt.disabled = false;
  told.textContent = sorry;
  isOffered = !sorry;
  if (isOffered) return sheet.close();
  if (pass) its.again();
});
find("[data-not-now]").addEventListener("click", () => sheet.close());
sheet.addEventListener("close", () => {
  check?.end();
  check = undefined;
  giveIt.disabled = false;
  done(isOffered, "");
});

/** Shows a note as others will read it, and offers it if the reader says so. `then` hears whether it was, and what was in the way. */
export function openOffer(saved: Saved, sitekey: string, then: typeof done): void {
  [one, done, isOffered] = [saved, then, false];
  const { words, sign = "", offered } = saved.note!;
  name.value = offered?.name ?? recall("name", "");
  about.textContent = asSpoken(saved);
  likeThis.replaceChildren(leftBy({ words, sign, name: nameNow() }));
  told.textContent = "";
  sheet.showModal();
  title.focus();
  check = new PersonCheck(find("[data-check]"), sitekey);
}
