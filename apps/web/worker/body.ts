/** In bytes. Larger than anything that is asked here could be. */
const TOO_LARGE = 16_384;

/** What was sent, if it is an object and not too large. */
export async function bodyOf(request: Request): Promise<Record<string, unknown> | undefined> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of request.body ?? []) {
    size += part.byteLength;
    if (size > TOO_LARGE) return undefined;
    parts.push(part);
  }
  try {
    const body: unknown = JSON.parse(await new Blob(parts).text());
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}
