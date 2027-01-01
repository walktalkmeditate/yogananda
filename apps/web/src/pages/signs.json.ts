import { loadContent } from "@yogananda/content";
import type { APIRoute } from "astro";
import { signed } from "../notes/signed.ts";

/** The 108 signs with their drawings, for whoever opens a note. */
export const GET: APIRoute = () => new Response(JSON.stringify(signed(loadContent().signs)), { headers: { "Content-Type": "application/json" } });
