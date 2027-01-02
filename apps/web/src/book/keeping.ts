import { type Phone, phoneHere, type Recorded } from "../phone/phone.ts";
import { isHeardAt } from "../sound/from.ts";
import type { Recording } from "./leaf.ts";

/** The shelf that src/offline/keeper.js answers from, and the one for pages and their files. */
const [SHELF, READ] = ["voice", "read"];
const MADE = "X-Made";
const WAITS_MS = 20_000;
const ASKS_EVERY_MS = 400;
/** A page that turns to one chapter after another loads more than a browser remembers unasked. */
performance.setResourceTimingBufferSize(2000);

export const canKeep = (): boolean => import.meta.env.PROD && (phoneHere() !== undefined || ("serviceWorker" in navigator && "caches" in window));

export const keptAddress = (address: string): string => `/kept${address}`;
const levelsOf = (address: string): string => address.replace(/mp3$/, "json");
const isAnswering = (): boolean => canKeep() && navigator.serviceWorker.controller !== null;

/** In an app the phone keeps the recordings, and the pages came with it. */
const keptBy = async (phone: Phone, { address, made }: Pick<Recording, "address" | "made">): Promise<Recorded | undefined> => {
  const all = (await phone.recordings()).filter((one) => one.address === address);
  const own = all.find((one) => one.made === made);
  if (!own && all.length) await phone.letGoOf(address);
  if (own?.share === 1) for (const part of [(one: string) => one, levelsOf]) isHeardAt(keptAddress(part(address)), part(own.at));
  return own;
};

/** Whether somebody has asked for it, and it hasn't all come yet. */
export async function isOnItsWay(recording: Recording): Promise<boolean> {
  const phone = phoneHere();
  const own = phone && (await keptBy(phone, recording));
  return own !== undefined && own.share < 1;
}

/** Whether this recording is on this device. One that has been made anew since then is let go. */
export async function isKept(recording: Recording): Promise<boolean> {
  const phone = phoneHere();
  if (phone) return (await keptBy(phone, recording))?.share === 1;
  const { address, made } = recording;
  if (!isAnswering()) return false;
  const kept = await (await caches.open(SHELF)).match(keptAddress(address));
  if (kept && kept.headers.get(MADE) !== made) await letGo(address);
  return kept?.headers.get(MADE) === made;
}

export async function letGo(address: string): Promise<void> {
  const phone = phoneHere();
  if (phone) return phone.letGoOf(address);
  const shelf = await caches.open(SHELF);
  for (const one of [address, levelsOf(address)]) await shelf.delete(keptAddress(one));
}

/** The numbers of the chapters whose recording is on this device. */
export async function keptChapters(): Promise<number[]> {
  return (await keptAddresses()).flatMap((address) => /chapter-(\d+)\.mp3$/.exec(address)?.[1] ?? []).map(Number);
}
async function keptAddresses(): Promise<string[]> {
  const phone = phoneHere();
  if (phone) return (await phone.recordings()).filter(({ share }) => share === 1).map(({ address }) => address);
  return isAnswering() ? (await (await caches.open(SHELF)).keys()).map(({ url }) => url) : [];
}

/** The worker that answers with no signal comes with the altar, but a reader can arrive at a chapter first. */
async function untilAnswering(): Promise<void> {
  if (isAnswering()) return;
  await navigator.serviceWorker.register("/sw.js");
  await new Promise<void>((done, failed) => {
    navigator.serviceWorker.addEventListener("controllerchange", () => done(), { once: true });
    setTimeout(() => (isAnswering() ? done() : failed(new Error("nothing answers with no signal"))), WAITS_MS);
  });
}

/** Fetches a recording piece by piece, and says how much of it has come, 0 to 1. */
async function fetchWhole(address: string, came: (share: number) => void): Promise<Blob> {
  const answer = await fetch(address);
  if (!answer.ok || !answer.body) throw new Error(`${address}: ${answer.status}`);
  const size = Number(answer.headers.get("Content-Length"));
  const pieces: BlobPart[] = [];
  let have = 0;
  for (const reader = answer.body.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    pieces.push(value as BlobPart);
    have += value.length;
    if (size) came(have / size);
  }
  if (size && have !== size) throw new Error(`${address} broke off`);
  return new Blob(pieces);
}

async function keepOn(phone: Phone, recording: Recording, came: (share: number) => void): Promise<void> {
  await phone.fetchRecording(recording.address, recording.made);
  for (;;) {
    const own = await keptBy(phone, recording);
    if (!own) throw new Error(`${recording.address} didn't come`);
    came(own.share);
    if (own.share === 1) return;
    await new Promise((then) => setTimeout(then, ASKS_EVERY_MS));
  }
}

/** Keeps a chapter on this device: its recording, its page and whatever that needs, with the `places` of its listening room. */
export async function keepChapter(recording: Recording, page: string, places: Promise<string[]>, came: (share: number) => void): Promise<void> {
  const phone = phoneHere();
  if (phone) return keepOn(phone, recording, came);
  const { address, made } = recording;
  await untilAnswering();
  const [sound, levels] = [await fetchWhole(address, came), await fetch(levelsOf(address))];
  if (!levels.ok) throw new Error(`${levelsOf(address)}: ${levels.status}`);
  const read = await caches.open(READ);
  await read.add(page);
  const seen = await places;
  /* What the page has loaded so far, its pictures, and the faces that wait for the listening room. */
  const pictures = [document, ...[...document.querySelectorAll("template")].map(({ content }) => content)].flatMap((part) => [...part.querySelectorAll("img")].map(({ src }) => src));
  const addresses = [...performance.getEntriesByType("resource").map(({ name }) => name), ...pictures, ...seen].map((name) => new URL(name, location.origin));
  const files = new Set(addresses.filter(({ origin, pathname }) => origin === location.origin && pathname.startsWith("/_astro/")).map(({ pathname }) => pathname));
  for (const file of files) if (!(await caches.match(file))) await read.add(file);
  const shelf = await caches.open(SHELF);
  await shelf.put(keptAddress(levelsOf(address)), levels);
  await shelf.put(keptAddress(address), new Response(sound, { headers: { "Accept-Ranges": "bytes", "Content-Type": "audio/mpeg", [MADE]: made } }));
  /* A worker from before there was a shelf knows nothing of it. */
  if (!(await fetch(keptAddress(levelsOf(address)))).ok) {
    await letGo(address);
    throw new Error("the worker doesn't answer from the shelf");
  }
  void navigator.storage?.persist?.();
}
