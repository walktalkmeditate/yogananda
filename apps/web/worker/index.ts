import { answerOffering, ringAgain } from "./offerings";
import { pieced } from "./pieces";
import { ranged } from "./ranged";
import { answerTogether } from "./together";
import type { Env } from "./types";

/** Answers what no file can: a part of a recording, what readers offer, and who else sits now. Every page is a file, which Cloudflare sends without asking here. */
export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      return await handle(request, env, ctx);
    } catch (err) {
      console.error("yogananda worker error", {
        url: request.url,
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
      });
      return new Response("Internal error", {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      });
    }
  },
  async scheduled(_event, env): Promise<void> {
    await ringAgain(env);
  },
} satisfies ExportedHandler<Env>;

async function handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const answered = (await answerTogether(request, env)) ?? (await answerOffering(request, env, ctx));
  if (answered) return answered;

  const url = new URL(request.url);
  if (!url.pathname.startsWith("/voice/")) return env.ASSETS.fetch(request);
  const long = await pieced(request, (path) => env.ASSETS.fetch(new URL(path, url)));
  const answer = long ?? (await ranged(request, await env.ASSETS.fetch(request)));
  /* The apps hold the site, but fetch its recordings from here. */
  const open = new Response(answer.body, answer);
  open.headers.set("Access-Control-Allow-Origin", "*");
  return open;
}
