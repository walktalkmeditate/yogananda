import { gathered, type Left, type Saved } from "@yogananda/core";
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
export async function leftHere(where: { chapter: string } | { day: string }, isWanted: (one: Left) => boolean = () => true): Promise<Left[][]> {
  const left = await leftAt(where);
  return gathered(
    left.filter(isWanted),
    saves().flatMap(({ note }) => note?.offered?.id ?? []),
  );
}

/** The small flame after words that others left something on. It opens what they left, so it is only there once that can be opened. */
export async function flameOf(places: Place[]): Promise<HTMLElement | undefined> {
  const reading = await import("./reading.ts").catch(() => undefined);
  if (!reading) return undefined;
  const flame = document.createElement("button");
  flame.type = "button";
  flame.className = "mark";
  flame.dataset["others"] = "";
  flame.ariaLabel = "What others have left here";
  flame.innerHTML = TWO_FLAMES;
  flame.addEventListener("click", (event) => {
    event.stopPropagation();
    reading.openLeft(places);
  });
  return flame;
}

type Line = Pick<Saved, "at" | "text"> & { day: string };

/** Keeps such a flame after a daily line. It asks only once the line is in view. Call what it returns whenever another line stands there. */
export function lineFlame(words: HTMLElement): (line: Line, about: string) => void {
  let [now, says, isInView]: [Line | undefined, string, boolean] = [undefined, "", false];
  const show = async () => {
    if (!isInView || !now) return;
    const [line, about] = [now, says];
    /* What was left on another line that once stood on this day isn't about this one. */
    const places = await leftHere({ day: line.day }, (one) => one.at.join() === line.at.join() && one.about === line.text);
    const flame = places.length ? await flameOf(places.map((left) => ({ about, left }))) : undefined;
    if (flame && line === now) words.append("\u00a0", flame);
  };
  new IntersectionObserver(([entry]) => {
    if (isInView || !entry?.isIntersecting) return;
    isInView = true;
    void show();
  }).observe(words);
  return (line, about) => {
    [now, says] = [line, about];
    void show();
  };
}
