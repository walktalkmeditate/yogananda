import { loadContent } from "@yogananda/content";
import { ONE_ALTAR } from "@yogananda/core";
import type { APIRoute } from "astro";
import { altarCard } from "../../cards/card.ts";

export const GET: APIRoute = async () => {
  const { masters } = loadContent();
  const pictures = ONE_ALTAR.map((id) => masters.find((master) => master.id === id)!.picture.file);
  return new Response(await altarCard(pictures), { headers: { "Content-Type": "image/jpeg" } });
};
