import { loadBook, loadContent } from "@yogananda/content";
import type { APIRoute, GetStaticPaths } from "astro";
import { altarCard, dayCard, mapCard, namedCard, yearCard } from "../../cards/card.ts";
import { sceneOfChapter } from "../../cards/chapters.ts";
import { spokenLines } from "../../line/spoken.ts";

type Draws = () => Promise<Uint8Array<ArrayBuffer>>;

/** The picture that each page is shared with, 1200 by 630. */
export const getStaticPaths = (() => {
  const content = loadContent();
  const { title } = content.sources["aoay-1946"]!;
  const cards: Record<string, Draws> = {
    altar: altarCard,
    within: () => namedCard("within", "The altar within", "One minute of stillness, before dark glass"),
    year: () => yearCard("A line for every day of the year", "From five masters, each with its source"),
    mala: () => namedCard("mala", "A mala of 108 beads", "To tell with one thumb, in the dark"),
    map: () => mapCard("Where the book happens", "A lamp in each place, lit when its chapter is finished", title),
    book: () => namedCard("yogananda", title, "The first edition of 1946, free to read", "Paramhansa Yogananda"),
    ...Object.fromEntries(content.masters.map(({ id, name, place }): [string, Draws] => [id, () => namedCard(id, name, place)])),
    ...Object.fromEntries(loadBook().map((chapter): [string, Draws] => [`chapter-${chapter.number}`, () => namedCard(sceneOfChapter(chapter.number), chapter.title, title, `Chapter ${chapter.number}`)])),
    ...Object.fromEntries(spokenLines(content.lines, content).map((line): [string, Draws] => [line.day, () => dayCard(line)])),
  };
  return Object.entries(cards).map(([name, draw]) => ({ params: { name }, props: { draw } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ draw: Draws }> = async ({ props }) => new Response(await props.draw(), { headers: { "Content-Type": "image/jpeg" } });
