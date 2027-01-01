import { apart } from "./apart.ts";

const root = document.documentElement;
/** Where a face is in its picture, in shares of it. Nothing is written over one. */
const FACE = { left: 0.24, right: 0.76, top: 0.1, bottom: 0.62 };
/** What was laid out last, so that it's only done again when something has changed. */
let laid = "";

/** When all the names are asked for, moves those apart that would lie over each other or out of the window. */
export function layNames(place: HTMLElement, isCrossing: boolean): void {
  const isAsked = "names" in root.dataset && !isCrossing;
  const shown = place.querySelectorAll(".spot:not([hidden])").length;
  const { near, standing } = root.dataset;
  const now = isAsked ? [place.id, innerWidth, innerHeight, shown, standing, near].join() : "";
  if (now === laid) return;
  laid = now;
  const names = [...document.querySelectorAll<HTMLElement>(".name, .spot span, .beside span")];
  for (const name of names) name.style.transform = "";
  if (!isAsked) return;
  const here = names.filter((name) => place.contains(name) && name.getClientRects().length && (near !== undefined) === (name.closest(".near") !== null));
  const stays = [...document.querySelectorAll(".corner > *"), ...place.querySelectorAll(".said[data-fresh]")].filter((one) => one.getClientRects().length).map((one) => one.getBoundingClientRect());
  /* From near, the pictures are somewhere else than where the page has them. */
  const faces = [...(near === undefined ? place.querySelectorAll(".picture") : [])].map((picture) => {
    const { left, top, width, height } = picture.getBoundingClientRect();
    return { left: left + width * FACE.left, right: left + width * FACE.right, top: top + height * FACE.top, bottom: top + height * FACE.bottom };
  });
  apart(here.map((name) => name.getBoundingClientRect()), [...stays, ...faces], { wide: innerWidth, high: innerHeight }).forEach(({ x, y }, i) => {
    if (x || y) here[i]!.style.transform = `translate(${x}px, ${y}px)`;
  });
}
