import { holding, isChanged, type Note, noteOn, type Offered, offeredAs, type Saved } from "@yogananda/core";
import { keepSaves, REFUSED, saves } from "../line/deeds.ts";
import { newKey } from "../altar/new-key.ts";
import { findOwn, give, type State, withdraw } from "./post.ts";

/** As many as the site answers for in one go. */
const ASKED_AT_ONCE = 100;

/** What the site said became of each offering, by its key. */
const states = new Map<string, State>();
/** Those that are being sent, by their key, until the site answers. */
const onTheirWay = new Map<string, Promise<unknown>>();

const STATE_WORDS: Record<State, string> = {
  waiting: "Waiting to be read.",
  welcome: "Others can see this.",
  declined: "It was read, and isn’t shown to others. It’s still yours here.",
};

/** The note can have come to be about other sentences by the time the site answers, so it is found by its key. */
function mark(key: string, offered: Offered | undefined): void {
  const one = holding(saves(), key);
  if (one) keepSaves(offeredAs(saves(), one, offered));
}

const isKnown = ({ id, key }: Offered): boolean => id !== undefined || states.has(key);

/** What to tell a reader about a note they offered. */
export function became(note: Note): string {
  const { offered } = note;
  if (!offered) return "";
  if (onTheirWay.has(offered.key)) return "It’s on its way.";
  if (!isKnown(offered)) return "It isn’t certain that your offering arrived.";
  const state = states.get(offered.key);
  return [state ? STATE_WORDS[state] : "You offered this to others.", isChanged(note) && "You’ve changed it since you offered it."].filter(Boolean).join(" ");
}

/** Whether a note can be offered, for the first time or again. */
export const canBeOffered = (note: Note): boolean => !note.offered || (!onTheirWay.has(note.offered.key) && (!isKnown(note.offered) || isChanged(note)));

/**
 * Offers a note, and says what is in the way if anything is. A new key is kept before it is sent, because without
 * that it could never be taken back. When nobody can say whether it arrived, the key stays, and another try
 * is the same offering. One that is offered again stays as it was until the site has the new words.
 */
export async function offerNote(saved: Saved, name: string, pass: string): Promise<string> {
  const before = noteOn(saves(), saved)?.offered;
  const offered: Offered = { ...before, key: before?.key ?? newKey(), name, on: saved.note!.on };
  const { key } = offered;
  if (!before) keepSaves(offeredAs(saves(), saved, offered));
  if (noteOn(saves(), saved)?.offered?.key !== key) return REFUSED;
  const sending = give(saved, offered, pass);
  onTheirWay.set(key, sending);
  const answer = await sending;
  onTheirWay.delete(key);
  if ("sorry" in answer) {
    mark(key, before ?? (answer.isLost ? offered : undefined));
    return answer.sorry;
  }
  states.set(key, answer.state);
  mark(key, { ...offered, id: answer.id });
  return "";
}

/** Takes an offering back from everyone, and says whether it is. One that is still on its way is waited for, or it would arrive after all. */
export async function takeBack(key: string): Promise<boolean> {
  await onTheirWay.get(key);
  if (!(await withdraw(key))) return false;
  states.delete(key);
  mark(key, undefined);
  return true;
}

/** Asks what became of the notes on these words. One that the site doesn't have was taken back on another device, or never arrived. */
export async function askAfter(some: Saved[]): Promise<void> {
  const asked = some.flatMap(({ note }) => note?.offered ?? []).slice(0, ASKED_AT_ONCE);
  if (!asked.length) return;
  const found = await findOwn(asked.map(({ key }) => key));
  found?.forEach((one, i) => {
    const [{ key, id, on }, now] = [asked[i]!, holding(saves(), asked[i]!.key)?.note?.offered];
    /* What was asked is out of date if it has been offered again since, or taken back. */
    if (!now || now.id !== id || now.on !== on || onTheirWay.has(key)) return;
    if (one) states.set(key, one.state);
    else states.delete(key);
    mark(key, one ? { ...now, id: one.id } : undefined);
  });
}
