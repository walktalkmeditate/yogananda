/**
 * Gets the site ready to take what readers offer: a Turnstile widget, the keeper's Telegram bot, the five values the
 * Worker needs, and the table they are kept in. It publishes nothing. Run it in a terminal of your own:
 *
 *     npm run offerings:open
 *
 * The bot's token is typed in here. It goes to Telegram and to Cloudflare, and is never shown or written down on this
 * computer. It can be run again, and uses the widget that is there.
 */
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";

const [SITE, WIDGET, DATABASE] = ["yogananda.app", "yogananda.app offerings", "yogananda-db"];
const BELL_AT = `https://${SITE}/api/telegram`;
const TELEGRAM = process.env["TELEGRAM_API"] ?? "https://api.telegram.org";
const WRANGLER = process.env["WRANGLER"] ?? "wrangler";
const WAITS_FOR_START_S = 300;
/** What Telegram answers when two programs ask for the same bot's messages. */
const ANOTHER_ASKS = 409;

/* Left to itself, readline shows what is typed even when the terminal has been told not to. */
const asking = createInterface({ input: process.stdin, output: process.stdout, terminal: false });
const say = (words = "") => console.log(words);
const stop = (words: string): never => {
  say(`\n${words}`);
  process.exit(1);
};

async function askQuietly(question: string): Promise<string> {
  const echo = (on: boolean) => spawnSync("stty", [on ? "echo" : "-echo"], { stdio: ["inherit", "ignore", "ignore"] });
  echo(false);
  try {
    return (await asking.question(question)).trim();
  } finally {
    echo(true);
    say();
  }
}

interface Outcome {
  isOk: boolean;
  out: string;
}
/** Runs wrangler without keeping logs of its own, since some of its answers hold secrets. */
function wrangler(args: string[], { input, isSeen = false }: { input?: string; isSeen?: boolean } = {}): Outcome {
  const env = { ...process.env, WRANGLER_WRITE_LOGS: "false", WRANGLER_LOG_SANITIZE: "true", WRANGLER_HIDE_BANNER: "true" };
  const { status, stdout } = spawnSync(WRANGLER, args, { encoding: "utf8", ...(isSeen ? { env, stdio: "inherit" } : { env: { ...env, CI: "1" }, input }) });
  return { isOk: status === 0, out: stdout ?? "" };
}

/** A bot can tell only one program what is said to it. */
const leaveItBe = (whose: string): never => stop(`${whose} listens to this bot, and only one can, so it would stop hearing its buttons and messages. Nothing was changed. Use a bot that nothing listens to: a new one takes a minute, with /newbot.`);

async function telegram<T>(token: string, method: string, body: object = {}): Promise<T | undefined> {
  let answer: { result?: T; error_code?: number };
  try {
    const asked = await fetch(`${TELEGRAM}/bot${token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    answer = (await asked.json()) as typeof answer;
  } catch {
    /* The address has the token in it, so nothing of the error is shown. */
    return undefined;
  }
  if (answer.error_code === ANOTHER_ASKS) leaveItBe("Another program");
  return answer.result;
}

interface Update {
  update_id: number;
  message?: { text?: string; from?: { id: number; first_name: string }; chat: { type: string } };
}

/** Waits for the keeper to press Start on their bot, and says who they are. */
async function whoStarts(token: string): Promise<{ id: number; first_name: string } | undefined> {
  const until = Date.now() + WAITS_FOR_START_S * 1000;
  let offset = 0;
  while (Date.now() < until) {
    const updates = (await telegram<Update[]>(token, "getUpdates", { offset, timeout: 20, allowed_updates: ["message"] })) ?? [];
    for (const { update_id, message } of updates) {
      offset = update_id + 1;
      if (message?.chat.type !== "private" || !message.text?.startsWith("/start") || !message.from) continue;
      const { id, first_name } = message.from;
      if (/^y/i.test(await asking.question(`“${first_name}” pressed Start. Is that you? (y/n) `))) return { id, first_name };
    }
  }
  return undefined;
}

interface Widget {
  name: string;
  sitekey: string;
  secret: string;
}
function widget(): Widget {
  const list = () => wrangler(["turnstile", "widget", "list", "--json"]);
  let found = list();
  if (!found.isOk) {
    say("Cloudflare needs you to sign in again, because this login can’t make Turnstile widgets yet. A browser window opens.");
    wrangler(["login"], { isSeen: true });
    found = list();
  }
  if (!found.isOk) stop("Cloudflare still doesn’t allow it. Nothing was changed there.");
  const old = (JSON.parse(found.out) as Widget[]).find(({ name }) => name === WIDGET);
  const made = old ? wrangler(["turnstile", "widget", "get", old.sitekey, "--json"]) : wrangler(["turnstile", "widget", "create", WIDGET, "--domain", SITE, "--mode", "managed", "--json"]);
  if (!made.isOk) stop("The Turnstile widget couldn’t be made.");
  return JSON.parse(made.out) as Widget;
}

say(`This gets ${SITE} ready to take what readers offer. Nothing on the site changes until it is next published.\n`);
say("First, the bot. In Telegram, open @BotFather. For a new one, send /newbot and give it any name. For one you have, send /mybots, choose it, then API Token. It must be one that no other program listens to.");
const token = await askQuietly("Paste the token here (it won’t show): ");
const bot = await telegram<{ username: string }>(token, "getMe");
if (!bot) stop("Telegram doesn’t know that token. Copy it again from @BotFather.");
const { url: heardAt } = (await telegram<{ url: string }>(token, "getWebhookInfo")) ?? stop("Telegram didn’t say whether anything listens to that bot. Run this again.");
if (heardAt && heardAt !== BELL_AT) leaveItBe(new URL(heardAt).host);
if (heardAt) await telegram(token, "deleteWebhook");
say(`Now open https://t.me/${bot!.username} and press Start.`);
const keeper = (await whoStarts(token)) ?? stop("Nobody pressed Start. Run this again when you’re ready.");

say("\nMaking the Turnstile widget…");
const { sitekey, secret } = widget();
const bell = randomBytes(32).toString("hex");
say("Keeping the five values in Cloudflare…");
const values = { TURNSTILE_SITEKEY: sitekey, TURNSTILE_SECRET: secret, TELEGRAM_TOKEN: token, TELEGRAM_SECRET: bell, TELEGRAM_AUTHOR: String(keeper.id) };
if (!wrangler(["secret", "bulk"], { input: JSON.stringify(values) }).isOk) stop("Cloudflare didn’t take the values. Run this again.");
say("Making the table for offerings…");
if (!wrangler(["d1", "migrations", "apply", DATABASE, "--remote"]).isOk) stop("The table couldn’t be made. The values are kept. Run this again.");
say("Telling Telegram where to send your answers…");
if (!(await telegram(token, "setWebhook", { url: BELL_AT, secret_token: bell, allowed_updates: ["message", "callback_query"], drop_pending_updates: true }))) stop("Telegram didn’t take the address. Run this again.");
await telegram(token, "sendMessage", { chat_id: keeper.id, text: "This is where offerings will come, each with two buttons: “Welcome it” and “Not this one”. They begin once the site is published." });
say("\nIt’s ready. Your bot has sent you a message to show that it can.");
asking.close();
