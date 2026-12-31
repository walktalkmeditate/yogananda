import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { findRoot } from "@yogananda/content";
import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";

/** For an iPhone's Home Screen, and for the manifest. `tools/icon` draws the icon itself. */
export const getStaticPaths = (() => ["180", "192", "512"].map((size) => ({ params: { size } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const icon = await readFile(join(findRoot(process.cwd()), "brand/icon/icon.png"));
  const picture = await sharp(icon).resize(Number(params["size"])).png().toBuffer();
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/png" } });
};
