import type { APIRoute } from "astro";
import sharp from "sharp";
import flame from "../../public/favicon.svg?raw";
import { icoOf } from "../icons/ico.ts";

const SIZES = [16, 32, 48, 96, 256];
/** The SVG is 32 wide, and is read at 72 dots to an inch if nothing else is said. */
const densityFor = (size: number) => (72 * size) / 32;

export const GET: APIRoute = async () => {
  const pictures = await Promise.all(SIZES.map(async (size) => ({ size, png: await sharp(Buffer.from(flame), { density: densityFor(size) }).resize(size, size).png().toBuffer() })));
  return new Response(icoOf(pictures), { headers: { "Content-Type": "image/x-icon" } });
};
