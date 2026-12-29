export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  UMAMI_HOST?: string;
  UMAMI_WEBSITE_ID?: string;
  // Test-only flag set via vitest miniflare bindings (never in prod secrets).
  // When "1", resolveUmami honors x-test-umami-* request headers so each
  // test can inject its own Umami target without an end-to-end mock.
  ALLOW_TEST_HEADERS?: string;
  /** How often one place may offer something. */
  OFFERINGS?: Pick<RateLimit, "limit">;
  /* Set only in Cloudflare. Without them the site takes no offerings. */
  TURNSTILE_SITEKEY?: string;
  TURNSTILE_SECRET?: string;
  TELEGRAM_TOKEN?: string;
  /** What Telegram proves itself with. */
  TELEGRAM_SECRET?: string;
  /** The author's own account number, the only one that can answer. */
  TELEGRAM_AUTHOR?: string;
  /** Where the bell is rung while the site is tried out. Otherwise it is Telegram itself. */
  TELEGRAM_API?: string;
}

/** Something a reader offered, as it is kept. `at` is a list, as JSON. */
export interface OfferingRow {
  id: string;
  chapter: number | null;
  day: string | null;
  at: string;
  about: string;
  words: string;
  name: string;
  sign: string;
  state: "waiting" | "welcome" | "declined";
  offered_at: number;
  told_at: number | null;
  reported_at: number | null;
  report_told_at: number | null;
}

export interface SlugRow {
  slug: string;
  url: string;
  title: string | null;
  description: string | null;
  image_url: string | null;
  og_source_url: string | null;
}
