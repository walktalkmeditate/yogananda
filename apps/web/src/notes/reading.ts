import type { Left } from "@yogananda/core";
import { leftBy } from "./left.ts";
import type { Place } from "./others.ts";
import { closesFromOutside } from "./outside.ts";
import { NO_SIGNAL, report, REPORTED } from "./post.ts";
import "./sheet.css";

const sheet = document.createElement("dialog");
sheet.className = "note-sheet";
sheet.setAttribute("aria-label", "What others have left here");
sheet.innerHTML = `
  <form method="dialog">
    <div data-places></div>
    <p class="told" role="status" data-told></p>
    <p class="ends"><button class="wick">Done</button></p>
  </form>`;
document.body.append(sheet);
closesFromOutside(sheet);
const [all, told] = [sheet.querySelector("[data-places]")!, sheet.querySelector("[data-told]")!];

/** Telling the keeper about one takes two presses. */
function reporting({ id, name }: Left): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "wick report";
  button.textContent = "Report";
  button.setAttribute("aria-label", `Report what ${name} left`);
  let isAsked = false;
  button.addEventListener("click", async () => {
    if (!isAsked) {
      isAsked = true;
      button.removeAttribute("aria-label");
      button.textContent = "Press again to report it";
      return;
    }
    button.disabled = true;
    const isTold = await report(id);
    button.disabled = false;
    told.textContent = isTold ? REPORTED : NO_SIGNAL;
    if (!isTold) return;
    button.remove();
    sheet.querySelector<HTMLElement>(".ends button")!.focus();
  });
  return button;
}

function placed({ about, left }: Place): HTMLElement[] {
  const [quote, list] = [document.createElement("blockquote"), document.createElement("ul")];
  quote.textContent = about;
  quote.tabIndex = -1;
  list.append(
    ...left.map((one) => {
      const [item, given] = [document.createElement("li"), leftBy(one)];
      given.append(reporting(one));
      item.append(given);
      return item;
    }),
  );
  return [quote, list];
}

export function openLeft(places: Place[]): void {
  all.replaceChildren(...places.flatMap(placed));
  told.textContent = "";
  sheet.showModal();
  all.querySelector("blockquote")!.focus();
}
