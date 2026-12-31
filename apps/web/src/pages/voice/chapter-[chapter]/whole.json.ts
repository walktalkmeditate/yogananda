import type { APIRoute } from "astro";
import { soundOf } from "../../../book/chapter.ts";
import { wholeOf } from "../../../sound/pieces.ts";

export { getStaticPaths } from "../chapter-[chapter].json.ts";

export const GET: APIRoute = ({ params }) => new Response(wholeOf(soundOf(Number(params["chapter"]))), { headers: { "Content-Type": "application/json" } });
