import type { APIRoute } from "astro";
import { wholeOf } from "../../../book/chapter.ts";

export { getStaticPaths } from "../chapter-[chapter].json.ts";

export const GET: APIRoute = ({ params }) => new Response(wholeOf(Number(params["chapter"])), { headers: { "Content-Type": "application/json" } });
