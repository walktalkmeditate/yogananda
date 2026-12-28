import { afterEach, beforeEach, vi } from "vitest";

type Reply = (request: Request) => Response | Promise<Response>;

/** Answers outbound requests by URL. Anything not listed fails, so no test reaches the network. */
export function useFakeNet() {
  const replies = new Map<string, Reply>();
  const calls: string[] = [];

  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const request = new Request(input as RequestInfo, init as RequestInit);
      calls.push(request.url);
      const reply = replies.get(request.url);
      if (!reply) throw new Error(`Unexpected request to ${request.url}`);
      return reply(request);
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    replies.clear();
    calls.length = 0;
  });

  return {
    calls,
    on: (url: string, reply: Reply) => void replies.set(url, reply),
  };
}

export const htmlPage = (body: string, headers: Record<string, string> = {}): Reply =>
  () => new Response(body, { headers: { "content-type": "text/html", ...headers } });

export const jsonPage = (body: string): Reply =>
  () => new Response(body, { headers: { "content-type": "application/json" } });

export const status = (code: number, body = ""): Reply => () => new Response(body, { status: code });
