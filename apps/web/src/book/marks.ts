import { type Left, onItsOwn, type Saved } from "@yogananda/core";
import { saves } from "../line/deeds.ts";
import { flameOf, leftHere } from "../notes/others.ts";
import { drawingOf, PLAIN } from "../notes/signs.ts";
import type { Leaf } from "./leaf.ts";

const keyOf = ({ at, text }: Saved): string => `${at.join()} ${text}`;

/** The reader's sign stands at the end of the last sentence that a note is about, and `opens` that note. */
export async function markNotes({ id, text, sentences }: Leaf, opens: (sentence: HTMLElement, note: Saved | undefined) => void): Promise<void> {
  const noted = saves().filter(({ kind, note }) => kind === "sentence" && note);
  const wanted = new Set(noted.map(keyOf));
  for (const mark of text.querySelectorAll<HTMLElement>("[data-note]")) if (!wanted.has(mark.dataset["note"]!)) mark.remove();
  for (const one of noted) {
    const sentence = sentences.find((other) => `${id}.${other.id}` === one.at.at(-1));
    if (!sentence) continue;
    const key = keyOf(one);
    let mark = [...sentence.querySelectorAll<HTMLElement>("[data-note]")].find(({ dataset }) => dataset["note"] === key);
    if (!mark) {
      mark = document.createElement("button");
      mark.className = "mark";
      mark.ariaLabel = "Your note";
      mark.dataset["note"] = key;
      mark.addEventListener("click", (event) => {
        event.stopPropagation();
        opens(sentence, saves().find((other) => keyOf(other) === key));
      });
      sentence.insertBefore(mark, sentence.querySelector("[data-others]"));
    }
    const sign = one.note!.sign ?? "";
    if (mark.dataset["sign"] === sign) continue;
    const drawing = await drawingOf(sign);
    if (drawing === undefined) mark.innerHTML ||= PLAIN.drawing;
    else {
      mark.innerHTML = drawing;
      mark.dataset["sign"] = sign;
    }
  }
}

/** After a sentence that others left something on, there is a small flame. */
export async function markOthers({ id, number, sentences }: Leaf): Promise<void> {
  const ends = new Map<HTMLElement, { about: string; left: Left[] }[]>();
  for (const left of await leftHere({ chapter: String(number) })) {
    const about = sentences.filter((sentence) => left[0]!.at.includes(`${id}.${sentence.id}`));
    const last = about.at(-1);
    if (last) ends.set(last, [...(ends.get(last) ?? []), { about: onItsOwn(about.map((one) => one.textContent!).join(" ")), left }]);
  }
  for (const [sentence, places] of ends) sentence.append((await flameOf(places)) ?? "");
}
