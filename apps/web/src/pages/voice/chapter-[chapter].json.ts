import type { APIRoute } from "astro";
import { levelsOf } from "../../book/chapter.ts";

export { getStaticPaths } from "./chapter-[chapter].mp3.ts";

export const GET: APIRoute = ({ params }) => new Response(levelsOf(Number(params["chapter"])), { headers: { "Content-Type": "application/json" } });
