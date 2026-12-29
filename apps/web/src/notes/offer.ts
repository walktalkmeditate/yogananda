import { asSpoken, noteOn, type Offered, offeredAs, type Saved } from "@yogananda/core";
import { keep, recall } from "../altar/keep.ts";
import { keepSaves, REFUSED, saves } from "../line/deeds.ts";
import { leftBy } from "./left.ts";
import { closesFromOutside } from "./outside.ts";
import { PersonCheck } from "./person.ts";
import { door, give, newKey, READS_FIRST } from "./post.ts";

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
    <input id="offer-name" maxlength="${LONGEST_NAME}" autocomplete="nickname" aria-describedby="offer-any" required>
    <p id="offer-any" class="quiet">Any name will do.</p>
    <p class="quiet">${READS_FIRST}</p>
    <div data-check></div>
    <p class="told" role="status" data-told></p>
    <p class="ends"><button data-give>Offer it</button><button type="button" data-not-now>Not now</button></p>
  </form>`;
document.body.append(sheet);
closesFromOutside(sheet);

const find = <T extends HTMLElement>(selector: string) => sheet.querySelector<T>(selector)!;
const [title, about, likeThis, name, told, giveIt] = [find("h2"), find("[data-about]"), find("[data-like-this]"), find<HTMLInputElement>("input"), find("[data-told]"), find<HTMLButtonElement>("[data-give]")];
const nameNow = (): string => name.value.replaceAll(/\s+/g, " ").trim();

let one: Saved;
let check: PersonCheck | undefined;
let closed: (isOffered: boolean) => void = () => undefined;
let isOffered = false;

/** Offers a note, and says what is in the way if anything is. Its key is kept before it is sent: without that, it could never be taken back. */
async function offerIt(saved: Saved, its: PersonCheck): Promise<string> {
  const mark = (offered: Offered | undefined) => keepSaves(offeredAs(saves(), saved, offered));
  const before = saved.note!.offered;
  const offered: Offered = { ...before, key: before?.key ?? newKey(), name: nameNow(), on: saved.note!.on };
  keep("name", offered.name);
  mark(offered);
  if (noteOn(saves(), saved)?.offered?.key !== offered.key) return REFUSED;
  const pass = await its.take();
  const answer = pass ? await give(saved, offered, pass) : { sorry: "The check that you’re a person didn’t load. Check your connection and try again.", isLost: false };
  its.again();
  if ("sorry" in answer) {
    if (before || !answer.isLost) mark(before);
    return answer.sorry;
  }
  mark({ ...offered, id: answer.id });
  return "";
}

name.addEventListener("input", () => (likeThis.querySelector("[data-name]")!.textContent = nameNow()));
sheet.querySelector("form")!.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (giveIt.disabled) return;
  giveIt.disabled = true;
  told.textContent = "One moment. If a box appears, tick it.";
  const [its, then] = [check!, closed];
  const sorry = await offerIt(one, its);
  /* The sheet can be closed while it is on its way. */
  if (check !== its) return then(!sorry);
  giveIt.disabled = false;
  told.textContent = sorry;
  isOffered = !sorry;
  if (isOffered) sheet.close();
});
find("[data-not-now]").addEventListener("click", () => sheet.close());
sheet.addEventListener("close", () => {
  check?.end();
  check = undefined;
  giveIt.disabled = false;
  closed(isOffered);
});

/** Shows a note as others will read it, and offers it if the reader says so. What is in the way comes back, if anything is. */
export async function openOffer(saved: Saved, then: (isOffered: boolean) => void): Promise<string> {
  const answer = await door();
  if ("sorry" in answer) return answer.sorry;
  [one, closed, isOffered] = [saved, then, false];
  const { words, sign = "", offered } = saved.note!;
  name.value = offered?.name ?? recall("name", "");
  about.textContent = asSpoken(saved);
  likeThis.replaceChildren(leftBy({ words, sign, name: nameNow() }));
  told.textContent = "";
  sheet.showModal();
  title.focus();
  check = new PersonCheck(find("[data-check]"), answer.sitekey);
  return "";
}
