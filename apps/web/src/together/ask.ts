import { phoneHere } from "../phone/phone.ts";

const PATIENCE_MS = 15_000;

/** Tells the site that somebody sits, and nothing else about them. It is asked as plainly as a page can ask, and goes through even while the page is left. */
export async function askTogether(key: string, minutes: number): Promise<string[] | undefined> {
  try {
    const answer = await fetch(`${phoneHere()?.from ?? ""}/api/together`, { method: "POST", body: JSON.stringify({ key, minutes: Math.round(minutes * 10) / 10 }), keepalive: true, signal: AbortSignal.timeout(PATIENCE_MS) });
    return answer.ok ? ((await answer.json()) as { lamps: string[] }).lamps : undefined;
  } catch {
    return undefined;
  }
}
