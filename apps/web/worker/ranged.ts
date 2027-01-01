export interface Part {
  start: number;
  end: number;
}

/** The part of a file this long that a Range header asks for, or nothing if it asks for no part, or for one it doesn't say clearly. A part past the end starts after it ends. */
export function partOf(range: string | null, size: number): Part | undefined {
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(range ?? "") ?? [];
  if (!first && !last) return undefined;
  return {
    start: first ? Number(first) : Math.max(0, size - Number(last)),
    end: first && last ? Math.min(Number(last), size - 1) : size - 1,
  };
}

/** Cloudflare sends a static file whole even when a part is asked for, and Safari won't play sound from a server that does. */
export async function ranged(request: Request, whole: Response): Promise<Response> {
  if (whole.status !== 200) return whole;
  const headers = new Headers(whole.headers);
  headers.set("Accept-Ranges", "bytes");
  if (request.method === "HEAD") return new Response(null, { headers });
  const file = await whole.arrayBuffer();
  const size = file.byteLength;
  const part = partOf(request.headers.get("Range"), size);
  if (!part) return new Response(file, { status: 200, headers });

  const { start, end } = part;
  headers.delete("Content-Length");
  if (start > end) {
    headers.set("Content-Range", `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
  return new Response(file.slice(start, end + 1), { status: 206, headers });
}
