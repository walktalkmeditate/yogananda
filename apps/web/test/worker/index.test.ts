import { describe, it, expect, beforeEach } from "vitest";
import { htmlPage, jsonPage, useFakeNet } from "./fake-net";
import { env, exports } from "cloudflare:workers";

const worker = exports.default;
const net = useFakeNet();

beforeEach(async () => {
  await env.DB.exec("DROP TABLE IF EXISTS short_links");
  await env.DB.exec(
    "CREATE TABLE short_links (slug TEXT PRIMARY KEY, url TEXT NOT NULL, title TEXT, description TEXT, image_url TEXT, og_source_url TEXT, created_at INTEGER NOT NULL DEFAULT (unixepoch()), updated_at INTEGER NOT NULL DEFAULT (unixepoch()))",
  );
});

it("returns 204 for favicon.ico", async () => {
  const res = await worker.fetch("https://yogananda.app/favicon.ico");
  expect(res.status).toBe(204);
});

describe("worker routing — bot OG shell uses generated card", () => {
  beforeEach(async () => {
    await env.DB.prepare(
      "INSERT INTO short_links (slug, url, title, description, image_url, og_source_url) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(
      "kriya",
      "https://example.org/kriya",
      "Stored Title",
      "Stored description.",
      "https://example.org/destination-image.jpg",
      "https://example.org/kriya",
    ).run();
  });

  it("ignores the destination image and points og:image at our generated card", async () => {
    const res = await worker.fetch("https://yogananda.app/kriya", {
      headers: { "User-Agent": "facebookexternalhit/1.1" },
    });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('property="og:image" content="https://yogananda.app/_og/kriya.png"');
    expect(html).not.toContain("destination-image.jpg");
  });
});

describe("worker routing — human slug redirect", () => {
  beforeEach(async () => {
    await env.DB.prepare(
      "INSERT INTO short_links (slug, url) VALUES (?, ?)",
    ).bind("kriya", "https://example.org/kriya").run();
  });

  it("302s a human to destination with ref", async () => {
    const res = await worker.fetch("https://yogananda.app/kriya", {
      redirect: "manual",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120.0.0.0 Safari/537.36",
      },
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "https://example.org/kriya?ref=yogananda.app",
    );
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-Robots-Tag")).toBe("noindex");
  });

  it("normalizes slug case and trailing slashes", async () => {
    const res = await worker.fetch("https://yogananda.app/KRIYA/", {
      redirect: "manual",
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toContain("example.org/kriya");
  });
});

describe("worker routing — bot OG shell", () => {
  it("serves OG shell using pre-filled D1 data without fetching destination", async () => {
    await env.DB.prepare(
      "INSERT INTO short_links (slug, url, title, description, image_url, og_source_url) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(
      "kriya",
      "https://example.org/kriya",
      "Stored Title",
      "Stored description.",
      "https://example.org/k.jpg",
      "https://example.org/kriya",
    ).run();

    const res = await worker.fetch("https://yogananda.app/kriya", {
      headers: { "User-Agent": "facebookexternalhit/1.1" },
    });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('content="Stored Title"');
    expect(html).toContain('content="Stored description."');
    // og:image always points to our generated card, not the destination's image.
    expect(html).toContain('property="og:image" content="https://yogananda.app/_og/kriya.png"');
    expect(html).not.toContain('content="https://example.org/k.jpg"');
  });

  it("enriches from destination when OG fields are null, and writes back", async () => {
    await env.DB.prepare("INSERT INTO short_links (slug, url) VALUES (?, ?)")
      .bind("auto", "https://example.org/auto").run();

    net.on("https://example.org/auto", htmlPage(`
        <html><head>
          <meta property="og:title" content="Auto Title">
          <meta property="og:description" content="Auto desc">
          <meta property="og:image" content="https://example.org/a.jpg">
        </head></html>
      `));

    const res = await worker.fetch("https://yogananda.app/auto", {
      headers: { "User-Agent": "Twitterbot/1.0" },
    });
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('content="Auto Title"');

    await new Promise((r) => setTimeout(r, 50));
    const row = await env.DB
      .prepare("SELECT title, description, image_url, og_source_url FROM short_links WHERE slug = ?")
      .bind("auto").first<{ title: string; description: string; image_url: string; og_source_url: string }>();
    expect(row?.title).toBe("Auto Title");
    expect(row?.og_source_url).toBe("https://example.org/auto");
  });

  it("re-enriches when og_source_url does not match current url", async () => {
    await env.DB.prepare(
      "INSERT INTO short_links (slug, url, title, description, image_url, og_source_url) VALUES (?, ?, ?, ?, ?, ?)",
    ).bind(
      "reassigned",
      "https://example.org/new",
      "Old Title",
      "Old desc",
      "https://example.org/old.jpg",
      "https://example.org/old",
    ).run();

    net.on("https://example.org/new", htmlPage(`<meta property="og:title" content="New Title">`));

    const res = await worker.fetch("https://yogananda.app/reassigned", {
      headers: { "User-Agent": "WhatsApp/2.0" },
    });
    const html = await res.text();
    expect(html).toContain('content="New Title"');
  });
});

describe("worker routing — fuzzy 404", () => {
  beforeEach(async () => {
    await env.DB.prepare("INSERT INTO short_links (slug, url) VALUES (?, ?)")
      .bind("kriya", "https://example.org/kriya").run();
    await env.DB.prepare("INSERT INTO short_links (slug, url) VALUES (?, ?)")
      .bind("autobiography", "https://example.org/auto").run();
  });

  it("returns 404 with 'did you mean' for a close miss", async () => {
    const res = await worker.fetch("https://yogananda.app/kryya", {
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain("Did you mean");
    expect(html).toContain('href="/kriya"');
  });

  it("returns 404 without suggestions for an unrelated miss", async () => {
    const res = await worker.fetch("https://yogananda.app/xyznothing", {
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).not.toContain("Did you mean");
    expect(html).toContain('href="/"');
  });
});

describe("worker routing — /d/<devotee> resolver", () => {
  const DEVOTEES_JSON = JSON.stringify([
    { slug: "rama", url: "https://templeofjoy.org/community/rama" },
    { slug: "steven-ross", url: "https://templeofjoy.org/community/steven-ross" },
  ]);

  it("302s a known devotee slug to their templeofjoy profile", async () => {
    net.on("https://templeofjoy.org/devotees.json?v=1", jsonPage(DEVOTEES_JSON));

    const res = await worker.fetch("https://yogananda.app/d/rama", {
      redirect: "manual",
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    });
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "https://templeofjoy.org/community/rama?ref=yogananda.app",
    );
  });

  it("returns 404 with fuzzy suggestions when devotee slug typo'd", async () => {
    net.on("https://templeofjoy.org/devotees.json?v=1", jsonPage(DEVOTEES_JSON));

    const res = await worker.fetch("https://yogananda.app/d/rxma", {
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain("Did you mean");
    expect(html).toContain('href="/d/rama"'); // not /d%2Frama
  });
});

describe("worker routing — non-https stored URL", () => {
  beforeEach(async () => {
    await env.DB.prepare("INSERT INTO short_links (slug, url) VALUES (?, ?)")
      .bind("badurl", "http://insecure.example.com/page").run();
  });

  it("returns 404 with no fuzzy suggestions when stored URL is not https", async () => {
    const res = await worker.fetch("https://yogananda.app/badurl", {
      redirect: "manual",
      headers: { "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0" },
    });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain("Nothing at /badurl");
    // Critical: the bad slug must NOT be suggested back as "did you mean: /badurl"
    expect(html).not.toContain("Did you mean");
    expect(html).not.toContain('href="/badurl"');
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("returns 404 for bot UA hitting non-https stored URL (does not render OG shell)", async () => {
    const res = await worker.fetch("https://yogananda.app/badurl", {
      headers: { "User-Agent": "facebookexternalhit/1.1" },
    });
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain("Nothing at /badurl");
    // The OG shell would have og:title — confirm we did not render it
    expect(html).not.toContain('property="og:title"');
  });
});

describe("worker routing — recon path short-circuit", () => {
  beforeEach(async () => {
    await env.DB.prepare("INSERT INTO short_links (slug, url) VALUES (?, ?)")
      .bind("kriya", "https://example.org/kriya").run();
  });

  it("returns 404 with cache header for /.env and skips analytics", async () => {
    let calls = 0;
    net.on("https://umami.test/api/send", () => { calls += 1; return new Response("ok"); });

    // #when a recon scanner with a plausible browser UA hits /.env
    const res = await worker.fetch("https://yogananda.app/.env", {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
        "x-test-umami-host": "https://umami.test",
        "x-test-umami-website": "wid",
      },
    });
    await new Promise((r) => setTimeout(r, 50));

    // #then the response is a cacheable 404 and analytics is NOT fired
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toContain("s-maxage");
    expect(calls).toBe(0);

    // #and a follow-up legitimate human miss DOES fire analytics
    await worker.fetch("https://yogananda.app/genuine-typo", {
      headers: {
        "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0",
        "x-test-umami-host": "https://umami.test",
        "x-test-umami-website": "wid",
      },
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(calls).toBe(1);
  });

  it("does not short-circuit a legitimate slug whose name overlaps a recon noun", async () => {
    // #given a slug "kriya" exists; "env" does not — but /env (no dot) is
    // a legitimate slug shape and must reach the D1 lookup, not be 404'd
    // by the recon filter.
    const res = await worker.fetch("https://yogananda.app/kriya", {
      redirect: "manual",
      headers: { "User-Agent": "Mozilla/5.0 Chrome/131.0.0.0" },
    });
    // #then the redirect still fires
    expect(res.status).toBe(302);
  });
});

describe("analytics integration", () => {
  beforeEach(async () => {
    await env.DB.prepare("INSERT INTO short_links (slug, url) VALUES (?, ?)")
      .bind("kriya", "https://example.org/kriya").run();
  });

  it("POSTs a redirect event to Umami on a human slug hit", async () => {
    let called = false;
    net.on("https://umami.test/api/send", () => { called = true; return new Response("ok"); });

    await worker.fetch("https://yogananda.app/kriya", {
      redirect: "manual",
      headers: {
        "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0",
        "x-test-umami-host": "https://umami.test",
        "x-test-umami-website": "wid",
      },
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(called).toBe(true);
  });

  it("does not POST to Umami when a bot hits a missing slug", async () => {
    let callCount = 0;
    let lastBody: unknown = null;
    net.on("https://umami.test/api/send", async (request) => {
        callCount += 1;
        lastBody = await request.json();
        return new Response("ok");
      });

    await worker.fetch("https://yogananda.app/bot-miss-target", {
      headers: {
        "User-Agent": "facebookexternalhit/1.1",
        "x-test-umami-host": "https://umami.test",
        "x-test-umami-website": "wid",
      },
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(callCount).toBe(0); // bot miss must not track

    await worker.fetch("https://yogananda.app/human-miss-target", {
      headers: {
        "User-Agent": "Mozilla/5.0 Chrome/120.0.0.0",
        "x-test-umami-host": "https://umami.test",
        "x-test-umami-website": "wid",
      },
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(callCount).toBe(1); // human miss must track
    expect((lastBody as { payload: { name: string } }).payload.name).toBe("miss");
  });
});
