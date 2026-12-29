export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  UMAMI_HOST?: string;
  UMAMI_WEBSITE_ID?: string;
  // Test-only flag set via vitest miniflare bindings (never in prod secrets).
  // When "1", resolveUmami honors x-test-umami-* request headers so each
  // test can inject its own Umami target without an end-to-end mock.
  ALLOW_TEST_HEADERS?: string;
}

export interface SlugRow {
  slug: string;
  url: string;
  title: string | null;
  description: string | null;
  image_url: string | null;
  og_source_url: string | null;
}
