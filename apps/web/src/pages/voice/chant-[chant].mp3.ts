import type { APIRoute } from "astro";
import { chantSound, chantSounds } from "../../chants/made.ts";

/** Only for "astro dev", as the chapters are. A built site has just the pieces. */
export const getStaticPaths = () => (import.meta.env.DEV ? chantSounds().map((chant) => ({ params: { chant } })) : []);

export const GET: APIRoute = ({ params }) => new Response(chantSound(params["chant"]!), { headers: { "Content-Type": "audio/mpeg" } });
