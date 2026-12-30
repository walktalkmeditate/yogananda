import type { APIRoute } from "astro";
import { recordedChapters, soundOf } from "../../book/chapter.ts";

/** Only for "astro dev", which runs without the worker that joins a chapter's pieces. A built site has just the pieces. */
export const getStaticPaths = () => (import.meta.env.DEV ? recordedChapters().map((chapter) => ({ params: { chapter: String(chapter) } })) : []);

export const GET: APIRoute = ({ params }) => new Response(soundOf(Number(params["chapter"])), { headers: { "Content-Type": "audio/mpeg" } });
