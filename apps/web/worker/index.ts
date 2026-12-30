import type { Env, SlugRow } from "./types";
import {
  appendRef,
  enrichFromDestination,
  isBotUA,
  ogShellHtml,
} from "./og";
import { notFoundHtml, suggest } from "./fuzzy";
import { trackEvent } from "./analytics";
import { renderOgCard } from "./og-card";
import { listDevoteeSlugs, resolveDevotee } from "./devotee-resolver";
import { isReconPath } from "./recon";
import { answerOffering, ringAgain } from "./offerings";
import { pieced } from "./pieces";
import { ranged } from "./ranged";

const REF_VALUE = "yogananda.app";

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      return await handle(request, env, ctx);
    } catch (err) {
      console.error("yogananda worker error", {
        url: request.url,
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
      });
      return new Response("Internal error", {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      });
    }
  },
  async scheduled(_event, env): Promise<void> {
    await ringAgain(env);
  },
} satisfies ExportedHandler<Env>;

async function handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/favicon.ico") {
    return new Response(null, { status: 204 });
  }

  const offering = await answerOffering(request, env, ctx);
  if (offering) return offering;

  if (url.pathname.startsWith("/voice/")) {
    const chapter = await pieced(request, (path) => env.ASSETS.fetch(new URL(path, url)));
    return chapter ?? ranged(request, await env.ASSETS.fetch(request));
  }

  // Note: /robots.txt is intercepted at the Cloudflare edge before reaching
  // this worker (Cloudflare's managed robots.txt with AI-bot disallows). We
  // intentionally do NOT add a worker handler — it would be dead code.

  // OG preview card: /_og/<slug>.png returns a generated PNG. No D1 lookup —
  // the card is purely visual, just the slug name on a branded background.
  // Long Cache-Control so social platforms cache aggressively.
  const ogMatch = url.pathname.match(/^\/_og\/([^/]+)\.png$/);
  if (ogMatch) {
    const cardSlug = decodeURIComponent(ogMatch[1]!).toLowerCase();
    const res = await renderOgCard(cardSlug);
    const headers = new Headers(res.headers);
    headers.set("Cache-Control", "public, max-age=86400, s-maxage=604800");
    headers.set("X-Robots-Tag", "noindex");
    return new Response(res.body, { status: res.status, headers });
  }

  // Recon-scan short-circuit: paths shaped like /.env, /wp-login.php, /_all_dbs
  // never resolve to a slug here. Returning a cached, plain 404 keeps these
  // probes off D1, fuzzy matching, and analytics.
  if (isReconPath(url.pathname)) {
    return new Response("Not found", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600, s-maxage=86400",
        "X-Robots-Tag": "noindex",
      },
    });
  }

  const slug = url.pathname.replace(/^\/+|\/+$/g, "").toLowerCase();

  const isBot = isBotUA(request.headers.get("User-Agent"));

  // /d/<slug> → resolved against templeofjoy.org's devotees.json. New
  // devotees on Temple of Joy auto-get a yogananda.app shortcut without
  // any change here. Pattern matches a single non-empty segment after d/.
  const devoteeMatch = slug.match(/^d\/([^/]+)$/);
  if (devoteeMatch) {
    const devoteeSlug = devoteeMatch[1]!;
    const devoteeUrl = await resolveDevotee(devoteeSlug);
    if (devoteeUrl) {
      if (!isBot) {
        fireTrack(request, env, ctx, "redirect", {
          slug: `d/${devoteeSlug}`,
          destination: devoteeUrl,
        });
      }
      return redirect(appendRef(devoteeUrl, REF_VALUE));
    }
    return notFoundResponse(request, env, ctx, slug, isBot);
  }

  const row = await env.DB
    .prepare(
      "SELECT slug, url, title, description, image_url, og_source_url FROM short_links WHERE slug = ?",
    )
    .bind(slug)
    .first<SlugRow>();

  if (!row) {
    return notFoundResponse(request, env, ctx, slug, isBot);
  }

  if (!isHttpsUrl(row.url)) {
    // Slug exists but the stored URL is malformed/non-https.
    // Treat as "broken" with a plain 404 — no fuzzy suggestions (would
    // suggest the same slug back), no analytics event (admin error,
    // not a user signal).
    console.warn("yogananda: non-https stored URL", { slug: row.slug, url: row.url });
    return badConfigResponse(slug);
  }

  if (!isBot) {
    fireTrack(request, env, ctx, "redirect", { slug: row.slug, destination: row.url });
    return redirect(appendRef(row.url, REF_VALUE));
  }

  return handleBotShell(row, env, ctx);
}

function redirect(location: string): Response {
  return new Response(null, {
    status: 302,
    headers: {
      Location: location,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function handleBotShell(
  row: SlugRow,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  let title = row.title ?? undefined;
  let description = row.description ?? undefined;
  let imageUrl = row.image_url ?? undefined;

  // Re-enrich only when the destination URL has changed since we last
  // attempted. A fresh row has og_source_url = NULL → first attempt fires.
  // After a SUCCESSFUL fetch (with or without OG data), og_source_url is
  // set to row.url so we don't keep hammering destinations that genuinely
  // have no OG metadata. Transient fetch failures don't update og_source_url,
  // so the next bot hit retries.
  const needsEnrichment = row.og_source_url !== row.url;

  if (needsEnrichment) {
    const extracted = await enrichFromDestination(row.url);
    if (extracted.ok) {
      title = extracted.title ?? title;
      description = extracted.description ?? description;
      imageUrl = extracted.imageUrl ?? imageUrl;

      ctx.waitUntil(
        env.DB.prepare(
          "UPDATE short_links SET title = ?, description = ?, image_url = ?, og_source_url = ?, updated_at = unixepoch() WHERE slug = ?",
        )
          .bind(
            title ?? null,
            description ?? null,
            imageUrl ?? null,
            row.url,
            row.slug,
          )
          .run(),
      );
    }
  }

  const html = ogShellHtml({
    slug: row.slug,
    destination: appendRef(row.url, REF_VALUE),
    title: title ?? titleCase(row.slug),
    description: description ?? "A link from yogananda.app",
    // Always use our generated card for visual consistency across shares.
    // The destination's image (if any) is intentionally ignored — yogananda.app
    // shares should look like a "set", not whatever the destination happens to have.
    imageUrl: `https://yogananda.app/_og/${encodeURIComponent(row.slug)}.png`,
  });

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

function titleCase(slug: string): string {
  return slug
    .split(/[-_]/)
    .map((p) => (p ? p[0]!.toUpperCase() + p.slice(1) : p))
    .join(" ");
}

function isHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

function resolveUmami(request: Request, env: Env): { host: string; websiteId: string } | null {
  let host = env.UMAMI_HOST ?? "";
  let websiteId = env.UMAMI_WEBSITE_ID ?? "";
  if (env.ALLOW_TEST_HEADERS === "1") {
    host = request.headers.get("x-test-umami-host") || host;
    websiteId = request.headers.get("x-test-umami-website") || websiteId;
  }
  if (!host || !websiteId) return null;
  return { host, websiteId };
}

function fireTrack(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  name: string,
  data?: Record<string, unknown>,
): void {
  const cfg = resolveUmami(request, env);
  if (!cfg) return;
  ctx.waitUntil(
    trackEvent({ request, umamiHost: cfg.host, websiteId: cfg.websiteId, name, data }),
  );
}

function badConfigResponse(slug: string): Response {
  return new Response(notFoundHtml(slug, []), {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

async function notFoundResponse(
  request: Request, env: Env, ctx: ExecutionContext, requestedSlug: string, isBot: boolean,
): Promise<Response> {
  const [all, devoteeSlugs] = await Promise.all([
    env.DB.prepare("SELECT slug FROM short_links LIMIT 500").all<{ slug: string }>(),
    listDevoteeSlugs(),
  ]);
  const dbCandidates = (all.results ?? []).map((r) => r.slug);
  const devoteeCandidates = devoteeSlugs.map((s) => `d/${s}`);
  const candidates = [...dbCandidates, ...devoteeCandidates];
  const suggestions = suggest(requestedSlug, candidates);
  if (!isBot) {
    fireTrack(request, env, ctx,
      suggestions.length ? "miss_suggested" : "miss",
      suggestions.length ? { slug: requestedSlug, suggestions } : { slug: requestedSlug },
    );
  }
  return new Response(notFoundHtml(requestedSlug, suggestions), {
    status: 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
