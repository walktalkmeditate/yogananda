import { onItsOwn } from "@yogananda/core";
import type { Env } from "../types";

const [IN_THE_BOOK, A_DAY] = [/^aoay\.1946\.ch(\d\d)\.(b\d+\.u\d+)$/, /^\d\d-\d\d$/];
const SENTENCE = /<span class="s"[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/span>/g;
const LINES = /data-lines[^>]*>([\s\S]*?)<\/script>/;
const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", "#39": "'", "#34": "\"" };
const plain = (html: string): string => html.replaceAll(/<[^>]*>/g, "").replaceAll(/&(#?\w+);/g, (all, name: string) => NAMED[name] ?? all);

/** Where words are, and what they say. */
export interface Place {
  chapter?: number;
  day?: string;
  about: string;
  from: string;
}

/** A page of the site, as it was built. */
async function page(env: Env, path: string): Promise<string | undefined> {
  const answer = await env.ASSETS.fetch(new Request(new URL(path, "https://yogananda.app")));
  return answer.ok ? answer.text() : undefined;
}

/** Finds these sentences on the site itself. They have to be there, one after another. */
async function inTheBook(env: Env, at: string[]): Promise<Place | undefined> {
  const parts = at.map((id) => IN_THE_BOOK.exec(id));
  const chapter = Number(parts[0]?.[1]);
  if (!parts.every((part) => part && Number(part[1]) === chapter)) return undefined;
  const sentences = [...((await page(env, `/book/${chapter}/`)) ?? "").matchAll(SENTENCE)];
  const first = sentences.findIndex(([, id]) => id === parts[0]![2]);
  const found = first < 0 ? [] : sentences.slice(first, first + at.length);
  if (found.length !== at.length || !found.every(([, id], i) => id === parts[i]![2])) return undefined;
  return { chapter, about: onItsOwn(found.map(([, , words]) => plain(words!)).join(" ")), from: `Autobiography of a Yogi, chapter ${chapter}` };
}

async function onItsDay(env: Env, at: string[], day: string): Promise<Place | undefined> {
  if (!A_DAY.test(day)) return undefined;
  const lines = LINES.exec((await page(env, `/day/${day}/`)) ?? "")?.[1];
  if (!lines) return undefined;
  const line = (JSON.parse(lines) as { day: string; at: string[]; text: string; who: string }[]).find((one) => one.day === day);
  return line && line.at.join() === at.join() ? { day, about: line.text, from: `${line.who}, ${day}` } : undefined;
}

export const placeOf = (env: Env, at: string[], day?: string): Promise<Place | undefined> => (day === undefined ? inTheBook(env, at) : onItsDay(env, at, day));

/** What a sign is called, or nothing if there is no such sign. */
export async function signCalled(env: Env, id: string): Promise<string | undefined> {
  const signs = JSON.parse((await page(env, "/signs.json")) ?? "[]") as { id: string; name: string }[];
  return signs.find((sign) => sign.id === id)?.name;
}
