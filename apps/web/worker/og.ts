const BOT_UA_PATTERNS = [
  // Link-preview unfurlers — get the OG shell, skip analytics.
  "facebookexternalhit",
  "twitterbot",
  "linkedinbot",
  "whatsapp",
  "slackbot",
  "telegrambot",
  "discordbot",
  "imessagelinkpresentation",
  "mastodon",
  "bluesky",
  "pinterest",
  "skypeuripreview",
  // Search + AI crawlers and SEO scanners. They don't need the OG shell,
  // but filtering them keeps Umami stats representative of real users.
  "googlebot",
  "bingbot",
  "duckduckbot",
  "yandexbot",
  "baiduspider",
  "applebot",
  "gptbot",
  "claudebot",
  "claude-web",
  "perplexitybot",
  "bytespider",
  "ahrefsbot",
  "semrushbot",
  "mj12bot",
  "dotbot",
];

export function isBotUA(ua: string | null): boolean {
  if (!ua) return false;
  const lower = ua.toLowerCase();
  return BOT_UA_PATTERNS.some((p) => lower.includes(p));
}

export function appendRef(destination: string, refValue: string): string {
  try {
    const u = new URL(destination);
    u.searchParams.set("ref", refValue);
    return u.toString();
  } catch {
    return destination;
  }
}

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 3000;

type MetaPriority = 1 | 2 | 3;
const PRIORITY_UNSET = Number.POSITIVE_INFINITY;

class OgExtractor {
  title?: string;
  description?: string;
  image?: string;
  private titlePriority: number = PRIORITY_UNSET;
  private descPriority: number = PRIORITY_UNSET;
  private imagePriority: number = PRIORITY_UNSET;
  private inTitle = false;
  private titleBuf = "";

  element(el: Element): void {
    const tag = el.tagName.toLowerCase();
    if (tag === "title") {
      this.inTitle = true;
      this.titleBuf = "";
      return;
    }
    if (tag !== "meta") return;
    const property = (el.getAttribute("property") || el.getAttribute("name") || "").toLowerCase();
    const content = el.getAttribute("content");
    if (!content) return;

    if (property === "og:title") this.setField("title", content, 1);
    else if (property === "twitter:title") this.setField("title", content, 2);
    else if (property === "og:description") this.setField("description", content, 1);
    else if (property === "twitter:description") this.setField("description", content, 2);
    else if (property === "description") this.setField("description", content, 3);
    else if (property === "og:image") this.setField("image", content, 1);
    else if (property === "twitter:image") this.setField("image", content, 2);
  }

  text(t: Text): void {
    if (!this.inTitle) return;
    this.titleBuf += t.text;
    if (t.lastInTextNode) {
      this.inTitle = false;
      const val = this.titleBuf.trim();
      if (val) this.setField("title", val, 3);
    }
  }

  private setField(
    field: "title" | "description" | "image",
    value: string,
    priority: MetaPriority,
  ): void {
    const current =
      field === "title"
        ? this.titlePriority
        : field === "description"
          ? this.descPriority
          : this.imagePriority;
    if (priority >= current) return;
    if (field === "title") {
      this.title = value;
      this.titlePriority = priority;
    } else if (field === "description") {
      this.description = value;
      this.descPriority = priority;
    } else {
      this.image = value;
      this.imagePriority = priority;
    }
  }
}

export type EnrichResult =
  | { ok: true; title?: string; description?: string; imageUrl?: string }
  | { ok: false };

export async function enrichFromDestination(url: string): Promise<EnrichResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (yogananda.app link previewer)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });
    if (!res.ok) return { ok: false };

    const contentLength = parseInt(res.headers.get("content-length") || "0", 10);
    if (contentLength > MAX_BYTES) return { ok: false };

    const cappedBody = capByteStream(res.body, MAX_BYTES);
    const cappedRes = new Response(cappedBody, { headers: res.headers });

    const extractor = new OgExtractor();
    try {
      const transformed = new HTMLRewriter().on("meta, title", extractor).transform(cappedRes);
      await transformed.text();
    } catch {
      // capByteStream errored mid-parse, or HTMLRewriter aborted.
      // Treat as a fetch failure rather than "fetched and found nothing".
      return { ok: false };
    }

    let imageUrl = extractor.image;
    if (imageUrl) {
      try {
        imageUrl = new URL(imageUrl, url).toString();
      } catch {
        imageUrl = undefined;
      }
    }
    return {
      ok: true,
      title: extractor.title,
      description: extractor.description,
      imageUrl,
    };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

function capByteStream(body: ReadableStream<Uint8Array> | null, limit: number): ReadableStream<Uint8Array> {
  if (!body) return new ReadableStream({ start(c) { c.close(); } });
  const reader = body.getReader();
  let total = 0;
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { done, value } = await reader.read();
      if (done) { controller.close(); return; }
      total += value.byteLength;
      if (total > limit) {
        void reader.cancel();
        controller.error(new Error("response exceeded byte cap"));
        return;
      }
      controller.enqueue(value);
    },
    cancel() { void reader.cancel(); },
  });
}

function escapeAttr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function ogShellHtml(args: {
  slug: string;
  destination: string;
  title: string;
  description: string;
  imageUrl?: string;
}): string {
  const { slug, destination, title, description, imageUrl } = args;
  const canonical = `https://yogananda.app/${slug}`;

  const imageTags = imageUrl
    ? `<meta property="og:image" content="${escapeAttr(imageUrl)}">
<meta property="og:image:secure_url" content="${escapeAttr(imageUrl)}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escapeAttr(args.title)} — yogananda.app">
<meta name="twitter:image" content="${escapeAttr(imageUrl)}">`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${escapeAttr(title)}</title>
<meta name="description" content="${escapeAttr(description)}">
<meta name="robots" content="noindex">
<meta property="og:site_name" content="yogananda.app">
<meta property="og:type" content="website">
<meta property="og:url" content="${escapeAttr(canonical)}">
<meta property="og:title" content="${escapeAttr(title)}">
<meta property="og:description" content="${escapeAttr(description)}">
${imageTags}
<meta name="twitter:card" content="${imageUrl ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${escapeAttr(title)}">
<meta name="twitter:description" content="${escapeAttr(description)}">
<meta http-equiv="refresh" content="0; url=${escapeAttr(destination)}">
</head>
<body>
<p><a href="${escapeAttr(destination)}">Continue →</a></p>
</body>
</html>`;
}
