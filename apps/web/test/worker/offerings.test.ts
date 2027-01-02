import { env as bound } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import schema from "../../migrations/0002_offerings.sql?raw";
import { answerOffering, ringAgain } from "../../worker/offerings";
import type { Env } from "../../worker/types";
import { useFakeNet } from "./fake-net";

const net = useFakeNet();
const [VERIFY, BOT] = ["https://challenges.cloudflare.com/turnstile/v0/siteverify", "https://api.telegram.org/botTOKEN"];
const PAGES: Record<string, string> = {
  "/book/10/": ["b5.u1", "b5.u2", "b5.u3", "b6.u1", "b6.u2", "b6.u3", "b6.u4", "b6.u5"].map((id) => `<span class="s" id="${id}" data-starts="1">Words of <i>${id}</i> &amp; more.</span>`).join(" "),
  "/day/03-09/": `<script type="application/json" data-lines>[{"day":"03-09","at":["aoay.1946.ch12.b9.u1"],"text":"Look fear in the face.","who":"Sri Yukteswar"}]</script>`,
  "/signs.json": JSON.stringify([{ id: "kites", name: "The two kites" }]),
};
let env: Env;
let isLimited: boolean;
let sent: { method: string; body: Record<string, unknown> }[];
let waited: Promise<unknown>[];
const ctx = { waitUntil: (work: Promise<unknown>) => void waited.push(work) } as unknown as ExecutionContext;
const ids = (...units: string[]) => units.map((unit) => `aoay.1946.ch10.${unit}`);
const good = { at: ids("b5.u2", "b5.u3"), words: "It taught me patience.", name: "Asha", sign: "kites", key: "a".repeat(43), token: "human" };

const ask = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const request = new Request(`https://yogananda.app${path}`, { method, headers: { "CF-Connecting-IP": "203.0.113.7", ...headers }, ...(body !== undefined && { body: typeof body === "string" ? body : JSON.stringify(body) }) });
  const answer = await answerOffering(request, env, ctx);
  await Promise.all(waited.splice(0));
  return answer!;
};
const offer = (change: object = {}) => ask("POST", "/api/offerings", { ...good, ...change });
const shown = async (where = "chapter=10") => ((await (await ask("GET", `/api/offerings?${where}`)).json()) as { offerings: Record<string, unknown>[] }).offerings;
/** Presses a button on the newest message that has it, or on one kept from before. */
const button = (answer: string, message = sent.filter(({ body }) => JSON.stringify(body["reply_markup"] ?? "").includes(`"${answer}:`)).at(-1)) => {
  const { inline_keyboard: rows } = message!.body["reply_markup"] as { inline_keyboard: { callback_data: string }[][] };
  return rows.flat().find(({ callback_data: data }) => data.startsWith(`${answer}:`))!.callback_data;
};
const press = (data: string, from = 42, secret = "bell") => ask("POST", "/api/telegram", { update_id: 1, callback_query: { id: "q", from: { id: from }, data, message: { message_id: 5, chat: { id: 42 } } } }, { "X-Telegram-Bot-Api-Secret-Token": secret });
const fillUp = () => env.DB.prepare("WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 200) INSERT INTO offerings (id, at, about, words, name, sign, offered_at) SELECT 'x' || i, '[]', '', '', '', '', 0 FROM n").run();
const idOf = async (answer: Response) => ((await answer.json()) as { id: string }).id;

beforeEach(async () => {
  await bound.DB.exec("DROP TABLE IF EXISTS offerings");
  for (const statement of schema.replaceAll(/--.*$/gm, "").split(";").map((one) => one.replaceAll(/\s+/g, " ").trim()).filter(Boolean)) await bound.DB.exec(statement);
  [isLimited, sent, waited] = [false, [], []];
  env = {
    ...bound,
    ASSETS: { fetch: async (asked: Request | string) => { const page = PAGES[new URL(typeof asked === "string" ? asked : asked.url).pathname]; return new Response(page ?? "", { status: page ? 200 : 404 }); } } as unknown as Fetcher,
    OFFERINGS: { limit: async () => ({ success: !isLimited }) },
    TURNSTILE_SITEKEY: "sitekey",
    TURNSTILE_SECRET: "secret",
    TELEGRAM_TOKEN: "TOKEN",
    TELEGRAM_SECRET: "bell",
    TELEGRAM_AUTHOR: "42",
  };
  /* A pass can only be used once, as the real ones. */
  const used = new Set<string>();
  net.on(VERIFY, async (request) => {
    const { response } = (await request.json()) as { response: string };
    const success = response.startsWith("human") && !used.has(response);
    used.add(response);
    return Response.json({ success });
  });
  for (const method of ["sendMessage", "editMessageText", "answerCallbackQuery"]) {
    net.on(`${BOT}/${method}`, async (request) => {
      sent.push({ method, body: (await request.json()) as Record<string, unknown> });
      return Response.json({ ok: true, result: { message_id: 5 } });
    });
  }
});

describe("an offering", () => {
  it("waits for the author, and nobody else sees it", async () => {
    const answer = await offer();
    expect([answer.status, await shown()]).toEqual([201, []]);
  });
  it("rings the author's bell with the sentence, the words, the name and the sign", async () => {
    const id = await idOf(await offer());
    const { method, body } = sent[0]!;
    expect([method, body["chat_id"]]).toEqual(["sendMessage", "42"]);
    for (const words of ["Words of b5.u2 & more. Words of b5.u3 & more.", "It taught me patience.", "Asha", "The two kites", "chapter 10"]) expect(body["text"]).toContain(words);
    expect(JSON.stringify(body["reply_markup"])).toContain(`welcome:${id}`);
  });
  it("is there for everyone once the author welcomes it", async () => {
    const id = await idOf(await offer());
    await press(button("welcome"));
    expect(await shown()).toEqual([{ id, at: good.at, words: good.words, name: "Asha", sign: "kites" }]);
  });
  it("can belong to a daily line", async () => {
    await offer({ at: ["aoay.1946.ch12.b9.u1"], day: "03-09" });
    await press(button("welcome"));
    expect([(await shown("day=03-09")).length, (await shown("chapter=12")).length]).toEqual([1, 0]);
  });
  it("on a daily line says which words it was about, because a day can be given another line", async () => {
    await offer({ at: ["aoay.1946.ch12.b9.u1"], day: "03-09" });
    await press(button("welcome"));
    expect((await shown("day=03-09"))[0]).toMatchObject({ about: "Look fear in the face." });
  });
  it("sent twice by a phone with a bad signal is one offering", async () => {
    const [first, second] = [await idOf(await offer()), await idOf(await offer())];
    expect([first === second, sent.length]).toEqual([true, 1]);
  });
  it("sent again after the author answered says what the answer was", async () => {
    await offer();
    await press(button("decline"));
    expect(await (await offer()).json()).toMatchObject({ state: "declined" });
  });
  it("sent again with other words, before anyone answered, is the newer one", async () => {
    await offer();
    await offer({ words: "It taught me hope.", token: "human again" });
    expect(sent).toHaveLength(2);
    await press(button("welcome"));
    expect((await shown()).map(({ words }) => words)).toEqual(["It taught me hope."]);
  });
  it("sent again with other words after it was welcomed waits again", async () => {
    await offer();
    await press(button("welcome"));
    await offer({ words: "Something else now.", token: "human again" });
    expect(await shown()).toEqual([]);
  });
  it("isn't taken for a link when a space is missing", async () => {
    expect((await offer({ words: "He gave me peace.In silence it came to me.Me, of all people...and at 5.30 a.m. too." })).status).toBe(201);
  });
  it("can be without a sign", async () => {
    expect((await offer({ sign: "" })).status).toBe(201);
  });
});

describe("what is turned away", () => {
  const refused: [string, object][] = [
    ["a robot", { token: "robot" }],
    ["nothing written", { words: " \n " }],
    ["no name to go by", { name: "  " }],
    ["a name that is too long", { name: "a".repeat(41) }],
    ["words that are too long", { words: "a".repeat(601) }],
    ["a link", { words: "Read more at https://example.com/x" }],
    ["a link without its beginning", { words: "Go to cheap-malas.shop now" }],
    ["a link for a name", { name: "www.example.com" }],
    ["an address to write to", { words: "Write to me: a@example.com" }],
    ["a sentence that isn't in the book", { at: ids("b99.u1") }],
    ["a chapter that isn't", { at: ["aoay.1946.ch99.b1.u1"] }],
    ["sentences that aren't in a row", { at: ids("b5.u1", "b5.u3") }],
    ["more than six sentences", { at: ids("b5.u1", "b5.u2", "b5.u3", "b6.u1", "b6.u2", "b6.u3", "b6.u4") }],
    ["no sentence", { at: [] }],
    ["another day's line", { at: good.at, day: "03-09" }],
    ["a day that isn't", { day: "13-40" }],
    ["a sign nobody drew", { sign: "dragon" }],
    ["a key that could be guessed", { key: "123" }],
    ["something else altogether", { at: "x", words: 4 }],
  ];
  it.each(refused)("%s", async (_, change) => {
    const answer = await offer(change);
    expect([answer.status, sent.length, (await env.DB.prepare("SELECT count(*) AS n FROM offerings").first<{ n: number }>())!.n]).toEqual([400, 0, 0]);
  });
  it("what isn't JSON, or is far too large", async () => {
    expect([(await ask("POST", "/api/offerings", "{")).status, (await ask("POST", "/api/offerings", "x".repeat(20_000))).status]).toEqual([400, 400]);
  });
  it("too many at once from one place", async () => {
    isLimited = true;
    expect((await offer()).status).toBe(429);
  });
  it.each(["TURNSTILE_SITEKEY", "TURNSTILE_SECRET", "TELEGRAM_TOKEN", "TELEGRAM_SECRET", "TELEGRAM_AUTHOR"] as const)("everything, while %s isn't set", async (secret) => {
    delete env[secret];
    expect((await offer()).status).toBe(503);
  });
  it.each<[string, () => Response]>([["is down", () => { throw new Error("no answer"); }], ["answers with a page", () => new Response("<html>", { status: 502 })]])("everything, while the bot check %s, and says so", async (_, reply) => {
    net.on(VERIFY, reply);
    const answer = await offer();
    expect([answer.status, await answer.json()]).toEqual([503, { why: "resting" }]);
  });
  it("everything, while more wait than one person can read", async () => {
    await fillUp();
    expect((await offer()).status).toBe(503);
  });
});

describe("the door", () => {
  const door = async () => { const answer = await ask("GET", "/api/offerings/door"); return [answer.status, await answer.json()]; };
  it("is open, and has what the bot check needs", async () => {
    expect(await door()).toEqual([200, { sitekey: "sitekey" }]);
  });
  it("is closed until everything is set", async () => {
    delete env.TELEGRAM_TOKEN;
    expect(await door()).toEqual([503, { why: "resting" }]);
  });
  it("is closed while more wait than one person can read", async () => {
    await fillUp();
    expect(await door()).toEqual([503, { why: "resting" }]);
  });
});

describe("the author's answer", () => {
  it("can be no", async () => {
    await offer();
    await press(button("decline"));
    expect(await shown()).toEqual([]);
  });
  it("can be undone", async () => {
    await offer();
    await press(button("welcome"));
    await press(button("undo"));
    expect(await shown()).toEqual([]);
  });
  it("shows on the message, and the button stops waiting", async () => {
    const id = await idOf(await offer());
    const answer = (await (await press(button("welcome"))).json()) as Record<string, unknown>;
    expect(answer).toMatchObject({ method: "answerCallbackQuery", callback_query_id: "q" });
    expect(sent.at(-1)).toMatchObject({ method: "editMessageText", body: { chat_id: 42, message_id: 5 } });
    expect(JSON.stringify(sent.at(-1)!.body)).toContain(`undo:${id}`);
  });
  it("is only taken from the author", async () => {
    await offer();
    await press(button("welcome"), 43);
    expect(await shown()).toEqual([]);
  });
  it("is only taken from Telegram", async () => {
    await offer();
    const answer = await press(button("welcome"), 42, "guess");
    expect([answer.status, await shown()]).toEqual([403, []]);
  });
  it("is only for the words it was asked about", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await offer();
    const old = button("welcome");
    vi.setSystemTime(Date.now() + 1000);
    await offer({ words: "Something the author hasn't read.", token: "human again" });
    const answer = (await (await press(old)).json()) as { text: string };
    expect([await shown(), answer.text]).toEqual([[], expect.stringMatching(/changed/)]);
    vi.useRealTimers();
  });
  it("to something that was taken back says so", async () => {
    const answer = (await (await press("welcome:gone:0")).json()) as { text: string };
    expect(answer.text).toMatch(/taken it back/);
  });
});

describe("whoever wrote it", () => {
  const own = { Authorization: `Bearer ${good.key}` };
  const found = async () => ((await (await ask("POST", "/api/offerings/mine", { keys: [good.key, "b".repeat(43)] })).json()) as { offerings: ({ id: string; state: string } | null)[] }).offerings;
  const state = async () => (await found()).map((one) => one?.state ?? null);
  it("can find it again if the answer never came", async () => {
    const id = await idOf(await offer());
    expect((await found())[0]).toEqual({ id, state: "waiting" });
  });
  it("can see whether it was read", async () => {
    await offer();
    const before = await state();
    await press(button("welcome"));
    expect([before, await state()]).toEqual([["waiting", null], ["welcome", null]]);
  });
  it("can take it back, everywhere", async () => {
    await offer();
    await press(button("welcome"));
    expect((await ask("DELETE", "/api/offerings", undefined, own)).status).toBe(204);
    expect([await shown(), await state()]).toEqual([[], [null, null]]);
  });
  it("is the only one who can", async () => {
    const id = await idOf(await offer());
    await press(button("welcome"));
    await ask("DELETE", "/api/offerings", undefined, { Authorization: `Bearer ${id}` });
    expect(await shown()).toHaveLength(1);
  });
});

describe("a report", () => {
  it("reaches the author once, who can take it down", async () => {
    const id = await idOf(await offer());
    await press(button("welcome"));
    sent.length = 0;
    await ask("POST", `/api/offerings/${id}/report`);
    await ask("POST", `/api/offerings/${id}/report`);
    expect(sent.filter(({ method }) => method === "sendMessage")).toHaveLength(1);
    expect(JSON.stringify(sent[0]!.body)).toContain(`decline:${id}`);
    await press(button("decline"));
    expect(await shown()).toEqual([]);
  });
  it("is told the next day if Telegram couldn't be reached", async () => {
    const id = await idOf(await offer());
    await press(button("welcome"));
    net.on(`${BOT}/sendMessage`, () => new Response("", { status: 500 }));
    await ask("POST", `/api/offerings/${id}/report`);
    const heard: string[] = [];
    net.on(`${BOT}/sendMessage`, async (request) => { heard.push(await request.text()); return Response.json({ ok: true }); });
    await ringAgain(env);
    await ringAgain(env);
    expect([heard.length, heard[0]]).toEqual([1, expect.stringContaining("reported")]);
  });
  it("on something nobody can see is nothing", async () => {
    const id = await idOf(await offer());
    sent.length = 0;
    await ask("POST", `/api/offerings/${id}/report`);
    expect(sent).toEqual([]);
  });
});

describe("the bell", () => {
  it("rings again the next day if it couldn't be heard", async () => {
    net.on(`${BOT}/sendMessage`, () => new Response("", { status: 500 }));
    await offer();
    let rings = 0;
    net.on(`${BOT}/sendMessage`, () => { rings += 1; return Response.json({ ok: true, result: { message_id: 5 } }); });
    await ringAgain(env);
    await ringAgain(env);
    expect(rings).toBe(1);
  });
  it("tells whoever is setting it up what their number is", async () => {
    const answer = await ask("POST", "/api/telegram", { update_id: 2, message: { text: "/start", chat: { id: 77 }, from: { id: 77 } } }, { "X-Telegram-Bot-Api-Secret-Token": "bell" });
    expect(await answer.json()).toMatchObject({ method: "sendMessage", chat_id: 77, text: expect.stringContaining("77") });
  });
});

it("leaves every other address alone", async () => {
  expect(await answerOffering(new Request("https://yogananda.app/kriya"), env, ctx)).toBeUndefined();
});

describe("in the apps", () => {
  const open = (answer: Response) => answer.headers.get("Access-Control-Allow-Origin");
  it("what others offered can be read, and reported", async () => {
    const id = await idOf(await offer());
    expect(open(await ask("GET", "/api/offerings?chapter=10"))).toBe("*");
    expect(open(await ask("POST", `/api/offerings/${id}/report`))).toBe("*");
  });
  it("nothing can be offered, or asked about by its key", async () => {
    expect(open(await offer())).toBeNull();
    expect(open(await ask("POST", "/api/offerings/mine", { keys: [good.key] }))).toBeNull();
  });
});
