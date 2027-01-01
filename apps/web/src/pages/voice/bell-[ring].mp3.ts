import type { Ring } from "@yogananda/core";
import type { APIRoute } from "astro";
import { bells, bellSound } from "../../sound/made.ts";

/** The bells of a sitting. */
export const getStaticPaths = () => bells().map((ring) => ({ params: { ring } }));

export const GET: APIRoute = ({ params }) => new Response(bellSound(params["ring"] as Ring), { headers: { "Content-Type": "audio/mpeg" } });
