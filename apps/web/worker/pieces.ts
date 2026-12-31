import { partOf, type Part } from "./ranged";

interface Whole {
  size: number;
  /** How long each piece is, except the last. */
  piece: number;
  tag: string;
}

/**
 * The sound of a chapter or a chant. It is kept in pieces, because Cloudflare takes no file over 25 MiB, and so that a part of it is sent
 * without reading the rest. Any other path is left to someone else.
 */
export async function pieced(request: Request, file: (path: string) => Promise<Response>): Promise<Response | undefined> {
  const name = /^(\/voice\/(?:chapter-\d+|chant-[a-z-]+))\.mp3$/.exec(new URL(request.url).pathname)?.[1];
  if (!name) return undefined;
  const found = await file(`${name}/whole.json`);
  if (!found.ok) return found;

  const { size, piece, tag } = await found.json<Whole>();
  const asked = request.headers;
  const etag = `"${tag}"`;
  const headers = new Headers({ "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=0, must-revalidate", "Content-Type": "audio/mpeg", ETag: etag });
  if (asked.get("If-None-Match") === etag) return new Response(null, { status: 304, headers });
  if (request.method === "HEAD") {
    headers.set("Content-Length", String(size));
    return new Response(null, { headers });
  }

  const sameAsBefore = (asked.get("If-Range") ?? etag) === etag;
  const part = sameAsBefore ? partOf(asked.get("Range"), size) : undefined;
  if (part && part.start > part.end) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  if (part) headers.set("Content-Range", `bytes ${part.start}-${part.end}/${size}`);
  const sending = part ?? { start: 0, end: size - 1 };
  return new Response(joined(sending, piece, (n) => file(`${name}/${n}.mp3`)), { status: part ? 206 : 200, headers });
}

function joined({ start, end }: Part, piece: number, fetchPiece: (n: number) => Promise<Response>): ReadableStream {
  const { readable, writable } = new FixedLengthStream(end - start + 1);
  const writer = writable.getWriter();
  const send = async (): Promise<void> => {
    for (let n = Math.floor(start / piece); n * piece <= end; n++) {
      const answer = await fetchPiece(n);
      if (!answer.ok) throw new Error(`piece ${n} is missing`);
      const bytes = new Uint8Array(await answer.arrayBuffer());
      await writer.write(bytes.subarray(Math.max(0, start - n * piece), end + 1 - n * piece));
    }
    await writer.close();
  };
  // A player that jumps elsewhere drops the part it was reading, which is no failure.
  send().catch((reason: unknown) => writer.abort(reason).catch(() => undefined));
  return readable;
}
