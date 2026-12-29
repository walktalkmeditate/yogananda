import { loadContent } from "@yogananda/content";
import type { APIRoute } from "astro";
import { isRecorded, recordingOf } from "../../line/spoken.ts";

export const getStaticPaths = () =>
  loadContent()
    .lines.filter(({ day }) => isRecorded(day))
    .map(({ day }) => ({ params: { day } }));

export const GET: APIRoute = ({ params }) => new Response(recordingOf(`${params["day"]}.mp3`), { headers: { "Content-Type": "audio/mpeg" } });
