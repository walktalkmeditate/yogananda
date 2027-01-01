import { loadContent } from "@yogananda/content";
import type { APIRoute } from "astro";
import { spokenLines } from "../line/spoken.ts";
import type { Carried } from "../phone/plan-ahead.ts";

/** The year's lines, for the apps to tell one each day. */
export const GET: APIRoute = () => {
  const content = loadContent();
  const lines = spokenLines(content.lines, content).map(({ day, master, kind, text, who, from }): Carried => ({ day, master, kind, text, who, from }));
  return new Response(JSON.stringify(lines), { headers: { "Content-Type": "application/json" } });
};
