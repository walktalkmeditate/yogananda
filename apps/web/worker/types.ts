export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  /** How often one place may offer something. */
  OFFERINGS?: Pick<RateLimit, "limit">;
  /** How often one place may say that somebody sits. */
  TOGETHER?: Pick<RateLimit, "limit"> | undefined;
  /** How many new lamps one place may light for others to see. */
  NEW_LAMPS?: Pick<RateLimit, "limit"> | undefined;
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
