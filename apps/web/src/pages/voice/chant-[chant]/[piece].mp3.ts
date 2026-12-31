import type { APIRoute } from "astro";
import { chantSound, chantSounds } from "../../../chants/made.ts";
import { inPieces } from "../../../sound/pieces.ts";

export const getStaticPaths = () =>
  chantSounds().flatMap((chant) => inPieces(chantSound(chant)).map((sound, piece) => ({ params: { chant, piece: String(piece) }, props: { sound } })));

export const GET: APIRoute = ({ props }) => new Response(props["sound"] as Uint8Array<ArrayBuffer>, { headers: { "Content-Type": "audio/mpeg" } });
