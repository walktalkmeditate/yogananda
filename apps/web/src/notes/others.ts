import { gathered, type Left } from "@yogananda/core";
import { FLAME } from "../icons/drawings.ts";
import { saves } from "../line/deeds.ts";
import "./mark.css";
import { leftAt } from "./post.ts";

/** What others left about the same words. */
export interface Place {
  about: string;
  left: Left[];
}

const TWO_FLAMES = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path transform="translate(8.6 3.4) scale(1.7)" d="${FLAME}"/><path transform="translate(17.4 9.4) scale(1.1)" d="${FLAME}"/></svg>`;

/** What others left in a chapter or on a day, without what this reader offered. */
export async function leftHere(where: { chapter: string } | { day: string }): Promise<Left[][]> {
  const left = await leftAt(where);
  return gathered(left, saves().flatMap(({ note }) => note?.offered?.id ?? []));
}

/** The small flame after words that others left something on. It opens what they left. */
export function flameOf(places: Place[]): HTMLElement {
  const flame = document.createElement("button");
  flame.type = "button";
  flame.className = "mark";
  flame.dataset["others"] = "";
  flame.ariaLabel = "What others have left here";
  flame.innerHTML = TWO_FLAMES;
  flame.addEventListener("click", async (event) => {
    event.stopPropagation();
    (await import("./reading.ts")).openLeft(places);
  });
  return flame;
}

/** Keeps such a flame after a daily line. It asks only once the line is in view. Call what it returns with each day's line. */
export function lineFlame(words: HTMLElement): (day: string, about: string) => void {
  let [now, says, isInView] = ["", "", false];
  const show = async () => {
    if (!isInView || !now) return;
    const day = now;
    const places = (await leftHere({ day })).map((left) => ({ about: says, left }));
    if (day !== now) return;
    words.querySelector("[data-others]")?.remove();
    if (places.length) words.append("\u00a0", flameOf(places));
  };
  new IntersectionObserver(([entry]) => {
    if (isInView || !entry?.isIntersecting) return;
    isInView = true;
    void show();
  }).observe(words);
  return (day, about) => {
    [now, says] = [day, about];
    void show();
  };
}
