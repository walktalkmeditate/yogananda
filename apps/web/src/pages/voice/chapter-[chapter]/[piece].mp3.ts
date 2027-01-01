import type { APIRoute } from "astro";
import { recordedChapters, soundOf } from "../../../book/chapter.ts";
import { inPieces } from "../../../sound/pieces.ts";

export const getStaticPaths = () =>
  recordedChapters().flatMap((chapter) => inPieces(soundOf(chapter)).map((sound, piece) => ({ params: { chapter: String(chapter), piece: String(piece) }, props: { sound } })));

export const GET: APIRoute = ({ props }) => new Response(props["sound"] as Uint8Array<ArrayBuffer>, { headers: { "Content-Type": "audio/mpeg" } });
