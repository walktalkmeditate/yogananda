import type { APIRoute, GetStaticPaths } from "astro";
import sharp from "sharp";
import icon from "../../layouts/icon.svg?raw";

/** For an iPhone's Home Screen, and for the manifest. */
export const getStaticPaths = (() => ["180", "192", "512"].map((size) => ({ params: { size } }))) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ params }) => {
  const picture = await sharp(Buffer.from(icon)).resize(Number(params["size"])).png().toBuffer();
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/png" } });
};
