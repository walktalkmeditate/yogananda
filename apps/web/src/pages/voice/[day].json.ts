import type { APIRoute } from "astro";
import { recordingOf } from "../../line/spoken.ts";

export { getStaticPaths } from "./[day].mp3.ts";

export const GET: APIRoute = ({ params }) => new Response(recordingOf(`${params["day"]}.json`), { headers: { "Content-Type": "application/json" } });
