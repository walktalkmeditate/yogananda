import { ImageResponse } from "workers-og";

const FONT_URL = "https://cdn.jsdelivr.net/fontsource/fonts/cormorant-garamond@latest/latin-700-normal.ttf";

let cachedFont: ArrayBuffer | null = null;

async function loadCormorantBold(): Promise<ArrayBuffer> {
  if (cachedFont) return cachedFont;
  const res = await fetch(FONT_URL, {
    cf: { cacheTtl: 30 * 86400, cacheEverything: true },
  });
  if (!res.ok) throw new Error(`font fetch failed: ${res.status}`);
  cachedFont = await res.arrayBuffer();
  return cachedFont;
}

function escapeText(s: string): string {
  // Satori parses HTML — we never want a slug to inject markup.
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function renderOgCard(slug: string): Promise<Response> {
  const fontData = await loadCormorantBold();
  const safeSlug = escapeText(slug);

  // Satori needs explicit pixel dimensions on the root — `width: 100%`
  // collapses to content width since there's no defined parent. Long slugs
  // get scaled down via responsive font sizing in the slug element.
  const slugFontPx = slug.length <= 8 ? 180 : slug.length <= 14 ? 130 : 90;

  const html = `<div style="
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    width: 1200px;
    height: 630px;
    background: linear-gradient(180deg, #f4ede1 0%, #ead8b8 100%);
    font-family: 'Cormorant Garamond', serif;
    padding: 0 80px;
    box-sizing: border-box;
  ">
    <div style="
      display: flex;
      font-size: ${slugFontPx}px;
      color: #3d2817;
      line-height: 1;
      letter-spacing: -0.02em;
      text-align: center;
    ">${safeSlug}</div>
    <div style="
      display: flex;
      width: 96px;
      height: 1px;
      background: #5d3a1a;
      margin-top: 44px;
      margin-bottom: 28px;
      opacity: 0.45;
    "></div>
    <div style="
      display: flex;
      font-family: 'Cormorant Garamond', serif;
      font-size: 36px;
      color: #5d3a1a;
      letter-spacing: 0.06em;
      opacity: 0.85;
    ">yogananda.app</div>
  </div>`;

  return new ImageResponse(html, {
    width: 1200,
    height: 630,
    format: "png",
    fonts: [
      {
        name: "Cormorant Garamond",
        data: fontData,
        weight: 700,
      },
    ],
  });
}
