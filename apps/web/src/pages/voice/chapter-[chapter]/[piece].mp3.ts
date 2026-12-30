import type { APIRoute } from "astro";
import { piecesOf, recordedChapters } from "../../../book/chapter.ts";

export const getStaticPaths = () =>
  recordedChapters().flatMap((chapter) => piecesOf(chapter).map((sound, piece) => ({ params: { chapter: String(chapter), piece: String(piece) }, props: { sound } })));

export const GET: APIRoute = ({ props }) => new Response(props["sound"] as Uint8Array<ArrayBuffer>, { headers: { "Content-Type": "audio/mpeg" } });
