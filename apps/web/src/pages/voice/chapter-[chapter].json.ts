import type { APIRoute } from "astro";
import { levelsOf, recordedChapters } from "../../book/chapter.ts";

export const getStaticPaths = () => recordedChapters().map((chapter) => ({ params: { chapter: String(chapter) } }));

export const GET: APIRoute = ({ params }) => new Response(levelsOf(Number(params["chapter"])), { headers: { "Content-Type": "application/json" } });
