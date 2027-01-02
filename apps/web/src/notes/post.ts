import type { Left, Offered, Saved } from "@yogananda/core";
import { phoneHere } from "../phone/phone.ts";

/** On a bad signal, this long is long enough to wait. */
const PATIENCE_MS = 20_000;
const KEY_BYTES = 32;

export type State = "waiting" | "welcome" | "declined";
/** What the site has of an offering. */
export interface Found {
  id: string;
  state: State;
}

const KEEPER = "the keeper of this site";
export const NO_SIGNAL = "It didn’t go through. Check your connection and try again.";
const RESTING = "Offerings are resting for now. Your note is still here, and you can offer it another day.";
/** What the Worker answers with, in words for whoever is offering. */
const WHY: Record<string, string> = {
  resting: RESTING,
  slowly: "That was several in a row. Wait a minute, then offer it again.",
  words: "There is nothing written yet, or it is too long.",
  name: "Write what others can call you, in at most 40 letters. Any name will do.",
  link: "An offering can’t have a link or an address in it. Take it out of the words and the name, then offer it again.",
  place: "The words this is about have changed on the site since you saved them, so it can’t be offered.",
  robot: "The check that you’re a person didn’t pass. Try once more.",
};
const OUT_OF_STEP = "It couldn’t be offered. Reload the page and try again.";

export const REPORTED = `Reported. ${KEEPER[0]!.toUpperCase()}${KEEPER.slice(1)} will look at it.`;
export const READS_FIRST = `${KEEPER[0]!.toUpperCase()}${KEEPER.slice(1)} reads each offering first, and can’t write back. After that anyone can read it, here and in the apps.`;

interface Answer {
  isOk: boolean;
  status: number;
  body: unknown;
}

/** Nothing comes back if there is no signal, or if something other than the site answers, as the sign-in page of a train does. */
async function ask(path: string, asked: RequestInit = {}): Promise<Answer | undefined> {
  try {
    const answer = await fetch(`${phoneHere()?.from ?? ""}/api/offerings${path}`, { ...asked, signal: AbortSignal.timeout(PATIENCE_MS) });
    return { isOk: answer.ok, status: answer.status, body: answer.status === 204 ? undefined : await answer.json() };
  } catch {
    return undefined;
  }
}
const post = (path: string, body: object) => ask(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const whyNot = ({ status, body }: Answer): string => WHY[(body as { why?: string } | null)?.why ?? ""] ?? (status >= 500 ? RESTING : OUT_OF_STEP);

/** What the bot check needs, or why nothing can be offered now. */
export async function door(): Promise<{ sitekey: string } | { sorry: string }> {
  const answer = await ask("/door");
  if (!answer) return { sorry: "Offering a note needs a connection. It’s kept here until you have one." };
  return answer.isOk ? (answer.body as { sitekey: string }) : { sorry: whyNot(answer) };
}

export function newKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(KEY_BYTES));
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** Sends a note. `isLost` when nobody can say whether it arrived. */
export async function give({ at, day, note }: Saved, { key, name }: Offered, token: string): Promise<Found | { sorry: string; isLost: boolean }> {
  const { words, sign = "" } = note!;
  const answer = await post("", { at, ...(day && { day }), words, sign, name, key, token });
  if (!answer) return { sorry: `${NO_SIGNAL} It can’t arrive twice.`, isLost: true };
  return answer.isOk ? (answer.body as Found) : { sorry: whyNot(answer), isLost: false };
}

/** What the site has of these, in their order: null for one it doesn't have. Nothing at all if it can't be asked. */
export async function findOwn(keys: string[]): Promise<(Found | null)[] | undefined> {
  const answer = await post("/mine", { keys });
  return answer?.isOk ? (answer.body as { offerings: (Found | null)[] }).offerings : undefined;
}

export const withdraw = async (key: string): Promise<boolean> => (await ask("", { method: "DELETE", headers: { Authorization: `Bearer ${key}` } }))?.isOk ?? false;
export const report = async (id: string): Promise<boolean> => (await ask(`/${id}/report`, { method: "POST" }))?.isOk ?? false;

export async function leftAt(where: { chapter: string } | { day: string }): Promise<Left[]> {
  const answer = await ask(`?${new URLSearchParams(where)}`);
  return answer?.isOk ? (answer.body as { offerings: Left[] }).offerings : [];
}
