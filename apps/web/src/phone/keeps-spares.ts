import { SETTINGS } from "@yogananda/core";
import { keep, onKeep, recall } from "../altar/keep.ts";
import { allKept, keepAll } from "../line/all-kept.ts";
import { type Phone, phoneHere } from "./phone.ts";
import { asInSpare, changed, isEmpty, type LetGo, readSpare, type Spare, spareOf, takenIn, type Writer } from "./spare.ts";

/** Under this name an installation of the app keeps who it is, and when it wrote its last spare. */
const ME = "spare-by";
/** Somebody's place in the book changes with every sentence. That is written down as they leave. */
const AT_ONCE = new Set<string>(["saves", "saints", "finished", "sats", ...SETTINGS]);
const SOON_MS = 1000;

class Spares {
  private me = recall<Writer | undefined>(ME, undefined);
  /** The last one that was written here, as far as what is kept here goes back to it. */
  private last: Spare | undefined;
  private letGo: LetGo = {};
  private turn: Promise<void> = Promise.resolve();

  constructor(private readonly phone: Phone) {}

  /** One thing after another, or a spare that comes would lie across one that is being written. */
  private inTurn(work: () => Promise<void>): Promise<void> {
    this.turn = this.turn.then(work, work);
    return this.turn;
  }

  write(): Promise<void> {
    return this.inTurn(() => this.writeNow());
  }

  private async writeNow(): Promise<void> {
    const { me, last } = this;
    /* Where nothing can be kept, it would look as if everything had been let go of. */
    if (!me || recall<Writer | undefined>(ME, undefined)?.by !== me.by) return;
    const kept = asInSpare(allKept());
    const now = Math.max(Date.now(), me.at + 1);
    this.letGo = changed(last, kept, this.letGo, now);
    const isNews = last ? JSON.stringify([kept, this.letGo]) !== JSON.stringify([last.kept, last.letGo]) : !isEmpty(kept);
    if (!isNews) return;
    const mine = { by: me.by, at: now };
    const spare = spareOf(kept, this.letGo, mine);
    await this.phone.keepSpare(spare);
    this.last = readSpare(spare);
    this.me = mine;
    keep(ME, mine);
  }

  takeIn(): Promise<void> {
    return this.inTurn(async () => {
      const spares = (await this.phone.spares()).flatMap((one) => readSpare(one) ?? []);
      const isNew = this.me === undefined;
      const own = spares.find(({ by, at }) => by === this.me?.by && at === this.me.at);
      if (own && !this.last) [this.last, this.letGo] = [own, own.letGo];
      const before = asInSpare(allKept());
      const { all, letGo } = takenIn(before, changed(this.last, before, this.letGo, Date.now()), spares, this.me);
      const isMore = JSON.stringify(all) !== JSON.stringify(before);
      this.letGo = letGo;
      this.me ??= { by: crypto.randomUUID(), at: 0 };
      if (isMore) keepAll(all);
      keep(ME, this.me);
      await this.writeNow();
      if (!isMore) return;
      /* The altar that is open doesn't know yet of what came. One that was just put back begins again. Later, it is as if another page had kept it. */
      if (isNew && recall<Writer | undefined>(ME, undefined)) location.reload();
      else dispatchEvent(new StorageEvent("storage", { key: null }));
    });
  }
}

/** Everything that somebody would miss is written down for the phone's own backup as well, and comes back from there. */
export async function keepsSpares(): Promise<void> {
  const phone = phoneHere();
  if (!phone) return;
  const spares = new Spares(phone);
  await spares.takeIn();

  const later = (work: () => Promise<void>) => (): void => void work().catch((error: unknown) => console.error(error));
  let soon = 0;
  onKeep((key) => {
    if (!AT_ONCE.has(key)) return;
    clearTimeout(soon);
    soon = window.setTimeout(later(() => spares.write()), SOON_MS);
  });
  phone.onSpare(later(() => spares.takeIn()));
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && later(() => spares.write())());
}
