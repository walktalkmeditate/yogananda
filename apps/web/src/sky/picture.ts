import { HUB, type SkyYear } from "@yogananda/core";
import { drawEye, drawYear } from "./drawn.ts";

/** In pixels: sharp enough to be printed as large as a page. */
const [WIDE, HIGH] = [2400, 3000];
/** How wide the sky is that the lines of `drawYear` were made for. The picture is that sky, seen larger. */
const MADE_FOR = 420;
const STARS = 900;

/** A year of somebody's sky as a picture to keep, with the time it was under it. */
export async function pictureOf(year: SkyYear, when: string): Promise<Blob> {
  await document.fonts.load("500 60px 'Eczar Variable'");
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDE, HIGH];
  const pen = canvas.getContext("2d")!;
  const [x, y, edge] = [WIDE / 2, HIGH * 0.46, WIDE * 0.43];
  const dark = pen.createRadialGradient(x, y, 0, x, y, HIGH * 0.72);
  dark.addColorStop(0, "#1a1714");
  dark.addColorStop(1, "#090808");
  pen.fillStyle = dark;
  pen.fillRect(0, 0, WIDE, HIGH);
  for (let i = 0; i < STARS; i++) {
    const bright = (i * 0.3819660113) % 1;
    const size = 1.4 + bright * 2.6;
    pen.fillStyle = `rgb(236 232 222 / ${0.08 + 0.4 * bright ** 3})`;
    pen.fillRect(((i * 0.754877666) % 1) * WIDE, ((i * 0.569840296) % 1) * HIGH, size, size);
  }
  const larger = edge / MADE_FOR;
  pen.save();
  pen.translate(x, y);
  pen.scale(larger, larger);
  drawYear(pen, year, MADE_FOR);
  drawEye(pen, MADE_FOR * HUB * 0.38);
  pen.restore();
  pen.fillStyle = "#bdb8ad";
  pen.font = "400 58px 'Eczar Variable', Georgia, serif";
  pen.textAlign = "center";
  pen.fillText(when, x, HIGH - 190);
  return new Promise((done, fail) => canvas.toBlob((picture) => (picture ? done(picture) : fail(new Error("No picture came of it"))), "image/png"));
}

/** Hands it to whatever the visitor keeps pictures with, or to their downloads. */
export async function giveAway(picture: Blob, name: string): Promise<void> {
  const file = new File([picture], name, { type: picture.type });
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    const isShared = await navigator.share({ files: [file] }).then(
      () => true,
      /* Somebody who changed their mind wants no download either. A phone that found the touch too long ago does. */
      (error: unknown) => (error as Error).name === "AbortError",
    );
    if (isShared) return;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
