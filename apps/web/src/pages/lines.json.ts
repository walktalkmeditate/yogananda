import { loadContent } from "@yogananda/content";
import { asSpoken } from "@yogananda/core";
import type { APIRoute } from "astro";
import { spokenLines } from "../line/spoken.ts";
import type { Carried } from "../phone/plan-ahead.ts";

/** The year's lines, for the apps to tell one each day, and to write one beside the lamp on the home screen. */
export const GET: APIRoute = () => {
  const content = loadContent();
  const lines = spokenLines(content.lines, content).map(({ day, master, kind, text, who, from }): Carried => ({ day, master, who, says: asSpoken({ kind, text }), from }));
  return new Response(JSON.stringify(lines), { headers: { "Content-Type": "application/json" } });
};
