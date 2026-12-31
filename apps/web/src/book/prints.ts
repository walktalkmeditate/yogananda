import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";

const files = import.meta.glob<{ default: ImageMetadata }>("../../../../private/book/pictures/*.jpg", { eager: true });

function originalOf(file: string): ImageMetadata {
  const found = files[`../../../../private/book/pictures/${file}`];
  if (!found) throw new Error(`private/book/pictures/${file} is missing`);
  return found.default;
}

/** One of the book's own pictures, no wider than this, and never wider than it is. */
export async function printOf(file: string, widest: number): Promise<{ src: string; width: number; height: number }> {
  const original = originalOf(file);
  const width = Math.min(original.width, widest);
  const height = Math.round((width * original.height) / original.width);
  const { src } = await getImage({ src: original, format: "webp", width, height, quality: 88 });
  return { src, width, height };
}

export const isLying = (file: string): boolean => originalOf(file).width > originalOf(file).height;
