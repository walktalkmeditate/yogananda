import { NOTE, tidy } from "@yogananda/core";
import type { Env, OfferingRow } from "../types";
import { ring, ringAbout, showAnswer, type Told } from "./bell";
import { placeOf, signCalled } from "./book";

/** Larger than any offering could be. */
const TOO_LARGE = 16_384;
const LONGEST_NAME = 40;
/** More than this is more than one person can read. The site takes no new ones until some have been answered. */
const MOST_WAITING = 200;
const KEY = /^[\w-]{40,64}$/;
/** Anything that points somewhere else, with or without its beginning, or that could be written to. Endings that are also words, such as "in" and "me", are left out: a missing space isn't a link. */
const LINK = /https?:|www\.|\S@\S+\.\S|\b[\w-]+\.(?:com|net|org|info|biz|io|co|app|dev|xyz|top|site|online|store|shop|link|club|vip|ru|cn|uk|de|ly|gg|tv|cc)\b/i;
const VERIFY = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
/** How long a browser may show what others offered before it asks again. A welcomed one is there within this. */
const FRESH_S = 60;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => Response.json(body, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex", ...headers } });
/** `why` is a word for the page, which says it in its own way. */
const refuse = (why: string, status = 400) => json({ why }, status);

async function digest(text: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
/** An offering is known by its key's digest, so only the device that made it can speak for it. */
const idFrom = async (key: string): Promise<string> => (await digest(key)).slice(0, 24);

async function bodyOf(request: Request): Promise<Record<string, unknown> | undefined> {
  const text = await request.text();
  if (text.length > TOO_LARGE) return undefined;
  try {
    const body: unknown = JSON.parse(text);
    return typeof body === "object" && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

async function isPerson(env: Env, token: string): Promise<boolean> {
  const answer = await fetch(VERIFY, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ secret: env.TURNSTILE_SECRET, response: token }) });
  const { success } = await answer.json<{ success: boolean }>();
  return success;
}

async function told(env: Env, row: OfferingRow): Promise<Told> {
  const from = row.day ? `A daily line, ${row.day}` : `Autobiography of a Yogi, chapter ${row.chapter}`;
  const called = row.sign && (await signCalled(env, row.sign));
  return { ...row, from, ...(called && { sign_name: called }) };
}

const rowOf = (env: Env, id: string) => env.DB.prepare("SELECT * FROM offerings WHERE id = ?").bind(id).first<OfferingRow>();

async function ringFor(env: Env, row: OfferingRow): Promise<void> {
  if (await ring(env, await told(env, row))) await env.DB.prepare("UPDATE offerings SET told_at = ? WHERE id = ?").bind(Date.now(), row.id).run();
}

async function take(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (!env.TURNSTILE_SECRET || !env.TELEGRAM_TOKEN || !env.TELEGRAM_AUTHOR || !env.OFFERINGS) return refuse("resting", 503);
  const { success } = await env.OFFERINGS.limit({ key: request.headers.get("CF-Connecting-IP") ?? "" });
  if (!success) return refuse("slowly", 429);

  const body = await bodyOf(request);
  if (!body) return refuse("shape");
  const { at, day, words: typed, name: called, sign, key, token } = body;
  if (!Array.isArray(at) || !at.every((id): id is string => typeof id === "string") || !at.length || at.length > NOTE.sentences || !(day === undefined || typeof day === "string")) return refuse("place");
  if (typeof typed !== "string" || typeof called !== "string" || typeof sign !== "string" || typeof token !== "string" || typeof key !== "string" || !KEY.test(key)) return refuse("shape");
  const [words, name] = [typed.trim(), called.replaceAll(/\s+/g, " ").trim()];
  if (!words || words.length > NOTE.longest || !tidy(words)) return refuse("words");
  if (!name || name.length > LONGEST_NAME) return refuse("name");
  if (LINK.test(words) || LINK.test(name)) return refuse("link");

  const place = await placeOf(env, at, day);
  if (!place) return refuse("place");
  if (sign && !(await signCalled(env, sign))) return refuse("sign");
  const waiting = await env.DB.prepare("SELECT count(*) AS many FROM offerings WHERE state = 'waiting'").first<{ many: number }>();
  if (waiting!.many >= MOST_WAITING) return refuse("resting", 503);
  if (!(await isPerson(env, token))) return refuse("robot");

  const id = await idFrom(key);
  const { meta } = await env.DB.prepare("INSERT OR IGNORE INTO offerings (id, chapter, day, at, about, words, name, sign, offered_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, place.chapter ?? null, place.day ?? null, JSON.stringify(at), place.about, tidy(words), name, sign, Date.now())
    .run();
  if (meta.changes) ctx.waitUntil(rowOf(env, id).then((row) => row && ringFor(env, row)));
  return json({ id }, 201);
}

async function show(url: URL, env: Env): Promise<Response> {
  const [chapter, day] = [url.searchParams.get("chapter"), url.searchParams.get("day")];
  if (!chapter === !day) return refuse("place");
  const asked = chapter ? env.DB.prepare("SELECT id, at, words, name, sign FROM offerings WHERE chapter = ? AND state = 'welcome' ORDER BY offered_at").bind(Number(chapter)) : env.DB.prepare("SELECT id, at, words, name, sign FROM offerings WHERE day = ? AND state = 'welcome' ORDER BY offered_at").bind(day);
  const { results } = await asked.all<Pick<OfferingRow, "id" | "at" | "words" | "name" | "sign">>();
  return json({ offerings: results.map((one) => ({ ...one, at: JSON.parse(one.at) as string[] })) }, 200, { "Cache-Control": `public, max-age=${FRESH_S}` });
}

/** What became of a reader's own offerings, by the keys that only their device has. */
async function mine(request: Request, env: Env): Promise<Response> {
  const keys = (await bodyOf(request))?.["keys"];
  if (!Array.isArray(keys) || keys.length > 100 || !keys.every((key): key is string => typeof key === "string")) return refuse("shape");
  const states = await Promise.all(keys.map(async (key) => (await rowOf(env, await idFrom(key)))?.state ?? null));
  return json({ states });
}

async function takeBack(request: Request, env: Env): Promise<Response> {
  const key = /^Bearer (.+)$/.exec(request.headers.get("Authorization") ?? "")?.[1];
  if (!key) return refuse("shape");
  await env.DB.prepare("DELETE FROM offerings WHERE id = ?").bind(await idFrom(key)).run();
  return new Response(null, { status: 204 });
}

async function report(id: string, request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (env.OFFERINGS && !(await env.OFFERINGS.limit({ key: `report ${request.headers.get("CF-Connecting-IP") ?? ""}` })).success) return refuse("slowly", 429);
  const { meta } = await env.DB.prepare("UPDATE offerings SET reported_at = ? WHERE id = ? AND state = 'welcome' AND reported_at IS NULL").bind(Date.now(), id).run();
  if (meta.changes) ctx.waitUntil(rowOf(env, id).then(async (row) => row && ringAbout(env, await told(env, row))));
  return new Response(null, { status: 204 });
}

interface Update {
  message?: { text?: string; chat: { id: number } };
  callback_query?: { id: string; from: { id: number }; data?: string; message?: { message_id: number; chat: { id: number } } };
}
const ANSWERS = { welcome: "welcome", decline: "declined", undo: "waiting" } as const;

/** The author pressed a button. Telegram proves itself with the bell's secret, and the author by their own account. */
async function hear(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const secret = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (!env.TELEGRAM_SECRET || !secret || (await digest(secret)) !== (await digest(env.TELEGRAM_SECRET))) return refuse("secret", 403);
  const { message, callback_query: pressed } = ((await bodyOf(request)) ?? {}) as Update;
  if (message?.text === "/start") return json({ method: "sendMessage", chat_id: message.chat.id, text: `Your number is ${message.chat.id}.` });
  if (!pressed || String(pressed.from.id) !== env.TELEGRAM_AUTHOR) return json({});
  const say = (text: string) => json({ method: "answerCallbackQuery", callback_query_id: pressed.id, text });

  const [answer = "", id = ""] = (pressed.data ?? "").split(":");
  const state = ANSWERS[answer as keyof typeof ANSWERS];
  if (!state) return say("That button isn’t in use any more.");
  /* One that was welcomed again after a report can be reported again. */
  const { meta } = await env.DB.prepare("UPDATE offerings SET state = ?, reported_at = NULL WHERE id = ?").bind(state, id).run();
  if (!meta.changes) return say("Whoever wrote it has taken it back.");
  const at = pressed.message;
  if (at) ctx.waitUntil(rowOf(env, id).then(async (row) => row && showAnswer(env, at, await told(env, row), state)));
  return say({ welcome: "Welcomed", declined: "Not shown", waiting: "It waits again" }[state]);
}

/** Answers what readers offer to others, and nothing else. */
export async function answerOffering(request: Request, env: Env, ctx: ExecutionContext): Promise<Response | undefined> {
  const url = new URL(request.url);
  const asked = `${request.method} ${url.pathname}`;
  if (asked === "POST /api/offerings") return take(request, env, ctx);
  if (asked === "GET /api/offerings") return show(url, env);
  if (asked === "DELETE /api/offerings") return takeBack(request, env);
  if (asked === "POST /api/offerings/mine") return mine(request, env);
  if (asked === "POST /api/telegram") return hear(request, env, ctx);
  const reported = /^POST \/api\/offerings\/([0-9a-f]{24})\/report$/.exec(asked)?.[1];
  if (reported) return report(reported, request, env, ctx);
  return url.pathname.startsWith("/api/") ? refuse("nothing here", 404) : undefined;
}

/** Once a day: the bell rings for whatever the author hasn't been told of. */
export async function ringAgain(env: Env): Promise<void> {
  if (!env.TELEGRAM_TOKEN || !env.TELEGRAM_AUTHOR) return;
  const { results } = await env.DB.prepare("SELECT * FROM offerings WHERE state = 'waiting' AND told_at IS NULL ORDER BY offered_at LIMIT 20").all<OfferingRow>();
  for (const row of results) await ringFor(env, row);
}
