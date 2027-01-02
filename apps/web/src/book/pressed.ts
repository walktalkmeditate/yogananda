import { dayName } from "@yogananda/core";
import { pressedDay, pressedFlower } from "../altar/pressed.ts";

/** Each flower of the day as it dries between two pages, drawn from the same petals as the one on the altar. */
const files = import.meta.glob<string>("../pressed/*.webp", { eager: true, query: "?url", import: "default" });

/** How far it may lie turned, to each side, in degrees. */
const TURNS = 15;
/** How much of it lies above the sentence, as a share of its height. */
const ABOVE = 0.3;

/** The last flower that was given before today, dried. */
export function pressedPicture(): HTMLImageElement | undefined {
  const day = pressedDay();
  const flower = pressedFlower(day);
  const src = flower && files[`../pressed/${flower.name}.webp`];
  if (!src) return undefined;
  const picture = new Image(432, 720);
  picture.className = "pressed";
  picture.alt = `Pressed here is the ${flower.name} you gave on ${dayName(day!.slice(5))}.`;
  picture.draggable = false;
  picture.style.rotate = `${((flower.seed * 7) % (2 * TURNS + 1)) - TURNS}deg`;
  picture.src = src;
  return picture;
}

/** Lays it by the sentence where somebody stopped reading. It stays there, however far they read on. */
export function pressAt(text: HTMLElement, sentence: HTMLElement): void {
  const picture = pressedPicture();
  if (!picture) return;
  text.append(picture);
  const put = (): void => {
    const top = sentence.getClientRects()[0]!.top - text.getBoundingClientRect().top;
    picture.style.top = `${Math.max(0, top - picture.offsetHeight * ABOVE)}px`;
  };
  new ResizeObserver(put).observe(text);
  put();
}
