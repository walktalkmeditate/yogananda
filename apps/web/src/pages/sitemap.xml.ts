import { loadBook, loadContent } from "@yogananda/content";
import { PLACES } from "@yogananda/core";
import type { APIRoute } from "astro";

/** Every page that a search engine should know. */
export const GET: APIRoute = ({ site }) => {
  const paths = [
    ...PLACES.map((place) => (place === "altar" ? "/" : `/${place}/`)),
    ...["/book/", "/book/map/", "/year/", "/mala/", "/about/"],
    ...loadBook().map(({ number }) => `/book/${number}/`),
    ...loadContent().lines.map(({ day }) => `/day/${day}/`),
  ];
  const rows = paths.map((path) => `<url><loc>${new URL(path, site).href}</loc></url>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join("\n")}\n</urlset>\n`, { headers: { "Content-Type": "application/xml" } });
};
