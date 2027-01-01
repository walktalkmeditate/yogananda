import { dropLook, LOOK, LOOKS } from "../altar/keep.ts";
import { hourAt } from "./clock.ts";
import { endOf, type Look, stretchOf } from "./last-look.ts";

/** How many points a kept look has at most, and how finely it is kept. It is only seen until the altar itself is there. */
const [MOST_POINTS, QUALITY] = [1_000_000, 0.6];
/** How many are kept: the altar at two hours of the day, and a master or two. */
const MOST = 4;

/** Keeps how a place looks just now, to be shown first when someone comes back. Has to be called right after it was drawn. */
export function keepLook(canvas: HTMLCanvasElement, place: string, waits: boolean): void {
  const small = document.createElement("canvas");
  const scale = Math.min(1, Math.sqrt(MOST_POINTS / (canvas.width * canvas.height)));
  [small.width, small.height] = [Math.round(canvas.width * scale), Math.round(canvas.height * scale)];
  small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height);
  const now = new Date();
  const [from, to] = stretchOf(hourAt, now);
  const [wide, high] = [innerWidth, innerHeight];
  const look: Look = { key: `${place} ${waits ? "waits" : "lit"} ${Math.round(from)} ${wide}x${high}`, place, wide, high, from, to, ends: endOf(place, now), waits };
  small.toBlob(
    (picture) => {
      if (!picture) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const others = (JSON.parse(localStorage.getItem(LOOKS) ?? "[]") as Look[]).filter(({ key }) => key !== look.key);
          for (const { key } of others.splice(MOST - 1)) dropLook(key);
          localStorage.setItem(LOOKS, JSON.stringify([look, ...others]));
          localStorage.setItem(LOOK + look.key, reader.result as string);
        } catch {
          /* Private browsing can refuse storage, and then the altar comes up as it did the first time. */
        }
      };
      reader.readAsDataURL(picture);
    },
    "image/jpeg",
    QUALITY,
  );
}
