import type { ImageMetadata } from "astro";
import { getImage } from "astro:assets";

const pictures = import.meta.glob<{ default: ImageMetadata }>("../../../../private/photos/*.jpg", { eager: true });

/** A master's picture, as small a file as it can be at this width. */
export async function pictureNamed(file: string, width: number): Promise<{ src: string; width: number; height: number }> {
  const found = Object.entries(pictures).find(([path]) => path.endsWith(`/${file}`));
  if (!found) throw new Error(`private/photos/${file} is missing`);
  const original = found[1].default;
  const height = Math.round((width * original.height) / original.width);
  const { src } = await getImage({ src: original, format: "webp", width, height, quality: 84 });
  return { src, width, height };
}
