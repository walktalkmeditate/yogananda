import { describe, it, expect } from "vitest";
import { htmlPage, status, useFakeNet } from "./fake-net";
import { appendRef, enrichFromDestination, isBotUA, ogShellHtml } from "../../worker/og";

const net = useFakeNet();

describe("isBotUA", () => {
  it.each([
    ["facebookexternalhit/1.1", true],
    ["Mozilla/5.0 (compatible; Twitterbot/1.0)", true],
    ["LinkedInBot/1.0 (compatible)", true],
    ["WhatsApp/2.23.24.1 A", true],
    ["Slackbot-LinkExpanding 1.0", true],
    ["TelegramBot (like TwitterBot)", true],
    ["Mozilla/5.0 ... Discordbot/2.0", true],
    ["iMessageLinkPresentationBot", true],
    ["Mastodon/4.2.0", true],
    ["Bluesky Social", true],
    ["Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", true],
    ["Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)", true],
    ["Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)", true],
    ["Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)", true],
    ["Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)", true],
    ["Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)", true],
    ["Mozilla/5.0 (compatible; Bytespider; spider-feedback@bytedance.com)", true],
    ["Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120.0.0.0 Safari/537.36", false],
    ["Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile Safari/604.1", false],
    ["", false],
  ])("isBotUA(%j) → %s", (ua, expected) => {
    expect(isBotUA(ua)).toBe(expected);
  });

  it("returns false for null", () => {
    expect(isBotUA(null)).toBe(false);
  });
});

describe("appendRef", () => {
  it("adds ref to a URL with no query string", () => {
    expect(appendRef("https://example.org/page", "yogananda.app")).toBe(
      "https://example.org/page?ref=yogananda.app",
    );
  });

  it("appends ref to an existing query string", () => {
    expect(appendRef("https://example.org/p?x=1", "yogananda.app")).toBe(
      "https://example.org/p?x=1&ref=yogananda.app",
    );
  });

  it("does not duplicate ref if already present", () => {
    expect(appendRef("https://example.org/p?ref=yogananda.app", "yogananda.app")).toBe(
      "https://example.org/p?ref=yogananda.app",
    );
  });

  it("overwrites an existing ref with a different value", () => {
    expect(appendRef("https://example.org/p?ref=other", "yogananda.app")).toBe(
      "https://example.org/p?ref=yogananda.app",
    );
  });

  it("preserves fragment", () => {
    expect(appendRef("https://example.org/p#section", "yogananda.app")).toBe(
      "https://example.org/p?ref=yogananda.app#section",
    );
  });

  it("returns the input unchanged if parsing fails", () => {
    expect(appendRef("not a url", "yogananda.app")).toBe("not a url");
  });
});

describe("enrichFromDestination", () => {
  it("extracts og:title, og:description, og:image", async () => {
    net.on("https://example.org/kriya", htmlPage(`
        <html><head>
          <meta property="og:title" content="Kriya from OG">
          <meta property="og:description" content="desc from OG">
          <meta property="og:image" content="https://example.org/k.jpg">
        </head><body></body></html>
      `));

    const result = await enrichFromDestination("https://example.org/kriya");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.title).toBe("Kriya from OG");
    expect(result.description).toBe("desc from OG");
    expect(result.imageUrl).toBe("https://example.org/k.jpg");
  });

  it("falls back to twitter:* and then <title>/description meta", async () => {
    net.on("https://example.org/page", htmlPage(`
        <html><head>
          <title>Fallback Title</title>
          <meta name="description" content="Fallback desc">
          <meta name="twitter:title" content="TW Title">
        </head><body></body></html>
      `));

    const result = await enrichFromDestination("https://example.org/page");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.title).toBe("TW Title");
    expect(result.description).toBe("Fallback desc");
    expect(result.imageUrl).toBeUndefined();
  });

  it("resolves relative og:image against the destination origin", async () => {
    net.on("https://example.org/r", htmlPage(`<meta property="og:image" content="/img/cover.png">`));

    const result = await enrichFromDestination("https://example.org/r");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.imageUrl).toBe("https://example.org/img/cover.png");
  });

  it("returns ok:false on non-2xx response (so caller skips writeback and retries)", async () => {
    net.on("https://example.org/404", status(404, "Not found"));

    const result = await enrichFromDestination("https://example.org/404");
    expect(result).toEqual({ ok: false });
  });

  it("returns ok:false when Content-Length exceeds 5 MB", async () => {
    net.on("https://example.org/big", htmlPage("<html></html>", { "content-length": String(6 * 1024 * 1024) }));

    const result = await enrichFromDestination("https://example.org/big");
    expect(result).toEqual({ ok: false });
  });
});

describe("ogShellHtml", () => {
  const base = {
    slug: "kriya",
    destination: "https://example.org/kriya?ref=yogananda.app",
    title: "Kriya Yoga",
    description: "Direct path of meditation.",
  };

  it("includes og:title, og:description, og:url, og:site_name, og:type", () => {
    const html = ogShellHtml(base);
    expect(html).toContain('property="og:title" content="Kriya Yoga"');
    expect(html).toContain('property="og:description" content="Direct path of meditation."');
    expect(html).toContain('property="og:url" content="https://yogananda.app/kriya"');
    expect(html).toContain('property="og:site_name" content="yogananda.app"');
    expect(html).toContain('property="og:type" content="website"');
  });

  it("includes og:image when imageUrl provided", () => {
    const html = ogShellHtml({ ...base, imageUrl: "https://example.org/k.jpg" });
    expect(html).toContain('property="og:image" content="https://example.org/k.jpg"');
  });

  it("omits og:image when imageUrl absent", () => {
    const html = ogShellHtml(base);
    expect(html).not.toContain('property="og:image"');
  });

  it("includes twitter:card summary", () => {
    const html = ogShellHtml(base);
    expect(html).toMatch(/name="twitter:card" content="summary/);
  });

  it("includes meta refresh to destination", () => {
    const html = ogShellHtml(base);
    expect(html).toContain(
      '<meta http-equiv="refresh" content="0; url=https://example.org/kriya?ref=yogananda.app">',
    );
  });

  it("escapes content fields to avoid injection", () => {
    const html = ogShellHtml({ ...base, title: 'evil"><script>x</script>' });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&quot;");
    expect(html).toContain("&lt;script&gt;");
  });
});
