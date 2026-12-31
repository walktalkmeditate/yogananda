import type { APIRoute } from "astro";
import { chants, chantTold } from "../../chants/made.ts";

export const getStaticPaths = () => chants().map(({ id }) => ({ params: { chant: id } }));

export const GET: APIRoute = ({ params }) => new Response(chantTold(params["chant"]!), { headers: { "Content-Type": "application/json" } });
