import type { Env, OfferingRow } from "../types";

const LONGEST_QUOTE = 2400;

interface Button {
  text: string;
  callback_data: string;
  style?: "success" | "danger";
}
/** Whoever wrote it can change it while it waits, so a button also says which version it was shown with. */
const answering = (answer: string, { id, offered_at }: Told): string => `${answer}:${id}:${offered_at.toString(36)}`;
const [WELCOME, DECLINE, UNDO] = [
  (one: Told): Button => ({ text: "Welcome it", callback_data: answering("welcome", one), style: "success" }),
  (one: Told, text = "Not this one"): Button => ({ text, callback_data: answering("decline", one), style: "danger" }),
  (one: Told): Button => ({ text: "Undo", callback_data: answering("undo", one) }),
];

async function call(env: Env, method: string, body: object): Promise<boolean> {
  try {
    const answer = await fetch(`${env.TELEGRAM_API ?? "https://api.telegram.org"}/bot${env.TELEGRAM_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!answer.ok) console.error("The bell didn't ring", { method, status: answer.status });
    return answer.ok;
  } catch {
    /* The address has the bot's secret in it, so nothing of the error is written down. */
    console.error("The bell couldn't be reached", { method });
    return false;
  }
}

/** The message is plain text. Whatever a reader wrote can't become a link or a button in it. */
function telling({ about, words, name, sign_name, from }: Told, first = ""): string {
  const quote = about.length > LONGEST_QUOTE ? `${about.slice(0, LONGEST_QUOTE)}…` : about;
  return [first, quote, from, "———", words, `${name}${sign_name ? `, with the sign “${sign_name}”` : ""}`].filter(Boolean).join("\n\n");
}

export type Told = Pick<OfferingRow, "id" | "about" | "words" | "name" | "offered_at"> & { from: string; sign_name?: string };
const plain = (text: string, buttons: Button[]) => ({ text, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [buttons] } });

export const ring = (env: Env, one: Told): Promise<boolean> => call(env, "sendMessage", { chat_id: env.TELEGRAM_AUTHOR, ...plain(telling(one), [WELCOME(one), DECLINE(one)]) });

export const ringAbout = (env: Env, one: Told): Promise<boolean> => call(env, "sendMessage", { chat_id: env.TELEGRAM_AUTHOR, ...plain(telling(one, "Someone reported this one."), [DECLINE(one, "Take it down")]) });

/** Shows on the message what the author chose. */
export function showAnswer(env: Env, message: { message_id: number; chat: { id: number } }, one: Told, state: OfferingRow["state"]): Promise<boolean> {
  const said = { welcome: "Welcomed. Others can see it.", declined: "Not shown to anyone.", waiting: "" }[state];
  return call(env, "editMessageText", { chat_id: message.chat.id, message_id: message.message_id, ...plain(telling(one, said), state === "waiting" ? [WELCOME(one), DECLINE(one)] : [UNDO(one)]) });
}
