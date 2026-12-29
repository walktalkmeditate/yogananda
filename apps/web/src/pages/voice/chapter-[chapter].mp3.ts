import type { APIRoute } from "astro";
import { recordedChapters, soundOf } from "../../book/chapter.ts";

export const getStaticPaths = () => recordedChapters().map((chapter) => ({ params: { chapter: String(chapter) } }));

export const GET: APIRoute = ({ params }) => new Response(soundOf(Number(params["chapter"])), { headers: { "Content-Type": "audio/mpeg" } });
