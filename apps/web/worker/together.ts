import { bodyOf } from "./body";
import type { Env } from "./types";

const PATH = "/api/together";
const KEY = /^[\w-]{40,64}$/;
/** Nobody can set a stick longer than this, in minutes. */
const LONGEST = 180;
const MINUTE_MS = 60_000;
/** Nobody sees more of them than this, so that the night stays a night. */
const SEEN = 24;
/** More than this at once is nobody sitting. */
const MOST = 5000;

/** The apps hold the site, and ask here. */
const answer = (body: unknown, status = 200): Response => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", "Access-Control-Allow-Origin": "*" } });

/** What others see of a lamp is made from its key, which only the phone that lit it has, and can't be turned back into it. */
async function idFrom(key: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key)));
  return [...bytes.slice(0, 8)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function asked(request: Request): Promise<{ key: string; minutes: number } | undefined> {
  const { key, minutes } = (await bodyOf(request)) ?? {};
  return typeof key === "string" && KEY.test(key) && typeof minutes === "number" && minutes >= 0 && minutes <= LONGEST ? { key, minutes } : undefined;
}

/**
 * Somebody sits, for so many minutes more, and is told which lamps burn beside theirs. With no minutes left, theirs goes out.
 * It burns on by itself, because a phone that is locked says nothing more. Whatever has gone out is forgotten here.
 */
export async function answerTogether(request: Request, env: Env): Promise<Response | undefined> {
  if (new URL(request.url).pathname !== PATH) return undefined;
  if (request.method !== "POST") return answer({ why: "shape" }, 405);
  const limited = await env.TOGETHER?.limit({ key: request.headers.get("CF-Connecting-IP") ?? "" });
  if (limited && !limited.success) return answer({ why: "slowly" }, 429);
  const told = await asked(request);
  if (!told) return answer({ why: "shape" }, 400);

  const [id, now] = [await idFrom(told.key), Date.now()];
  await env.DB.prepare("DELETE FROM lamps WHERE until <= ? OR id = ?").bind(now, id).run();
  if (!told.minutes) return answer({ lamps: [] });
  await env.DB.prepare("INSERT INTO lamps (id, until) SELECT ?, ? WHERE (SELECT count(*) FROM lamps) < ?").bind(id, now + told.minutes * MINUTE_MS, MOST).run();
  const { results } = await env.DB.prepare("SELECT id FROM lamps WHERE id <> ? ORDER BY id LIMIT ?").bind(id, SEEN).all<{ id: string }>();
  return answer({ lamps: results.map((lamp) => lamp.id) });
}
