import { loadContent } from "@yogananda/content";
import type { APIRoute, GetStaticPaths } from "astro";
import { cardOf } from "../../cards/card.ts";
import { spokenLines, type Spoken } from "../../line/spoken.ts";

export const getStaticPaths = (() => {
  const content = loadContent();
  return spokenLines(content.lines, content).map((line) => ({
    params: { day: line.day },
    props: { line, picture: content.masters.find(({ id }) => id === line.master)!.picture.file },
  }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ line: Spoken; picture: string }> = async ({ props }) =>
  new Response(await cardOf(props.line, props.picture), { headers: { "Content-Type": "image/jpeg" } });
