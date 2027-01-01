import type { APIRoute } from "astro";
import { bell, chants } from "../../chants/made.ts";

/** What ends the silence after a chant. */
export const getStaticPaths = () => (chants().length ? [{ params: { bell: "bell" } }] : []);

export const GET: APIRoute = () => new Response(bell(), { headers: { "Content-Type": "audio/mpeg" } });
