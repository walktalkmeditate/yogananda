import { altarDay } from "@yogananda/core";
import { type Look, stretchOf } from "./last-look.ts";

/** How wide a kept look is at most, in points, and how finely it is kept. It is only seen until the altar itself is there. */
const [WIDEST, QUALITY] = [1280, 0.6];
const [HOUR_MS, KEPT_FOR_H] = [3_600_000, 72];
/** How many are kept: a few hours of the day, lit and unlit. */
const MOST = 6;

export interface Seen {
  place: string;
  /** Whether its lamps still wait for the morning's flame. */
  waits: boolean;
  /** The hour of the sky, and of the clock. */
  sky: number;
  clock: number;
}

/** The first full hour at which another day of the altar has begun, or the last at which this look may still be shown. */
function endOf(waits: boolean, now: number): number {
  const today = altarDay(new Date(now));
  const hours = Array.from({ length: KEPT_FOR_H }, (_, i) => now + (i + 1) * HOUR_MS);
  return (waits ? undefined : hours.find((at) => altarDay(new Date(at)) !== today)) ?? hours.at(-1)!;
}

/** Keeps how an altar looks just now, to be shown first when someone comes back. Has to be called right after it was drawn. */
export function keepLook(canvas: HTMLCanvasElement, { place, waits, sky, clock }: Seen): void {
  const small = document.createElement("canvas");
  small.width = Math.min(canvas.width, WIDEST);
  small.height = Math.round((small.width * canvas.height) / canvas.width);
  small.getContext("2d")!.drawImage(canvas, 0, 0, small.width, small.height);
  const at = Date.now();
  const [from, to] = stretchOf(sky, clock);
  const [wide, high] = [innerWidth, innerHeight];
  small.toBlob(
    (picture) => {
      if (!picture) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const look: Look = { key: `${place} ${waits ? "waits" : "lit"} ${Math.round(from)} ${wide}x${high}`, place, wide, high, from, to, at, ends: endOf(waits, at), tended: localStorage.getItem("altar.tended") };
          const others = (JSON.parse(localStorage.getItem("looks") ?? "[]") as Look[]).filter(({ key }) => key !== look.key);
          for (const { key } of others.splice(MOST - 1)) localStorage.removeItem(`look ${key}`);
          localStorage.setItem(`look ${look.key}`, reader.result as string);
          localStorage.setItem("looks", JSON.stringify([look, ...others]));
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
