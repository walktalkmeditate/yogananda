import type { APIRoute } from "astro";
import { chantSound, chantSounds } from "../../../chants/made.ts";
import { wholeOf } from "../../../sound/pieces.ts";

export const getStaticPaths = () => chantSounds().map((chant) => ({ params: { chant } }));

export const GET: APIRoute = ({ params }) => new Response(wholeOf(chantSound(params["chant"]!)), { headers: { "Content-Type": "application/json" } });
