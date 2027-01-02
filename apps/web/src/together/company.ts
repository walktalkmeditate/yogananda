/** Every night these burn there, so that nobody sits alone. */
export const ALWAYS = ["lahiri-mahasaya", "babaji", "jesus", "sri-yukteswar", "yogananda"];

const ASKS_EVERY_S = 60;
/** In minutes: no stick burns longer. */
const LONGEST = 180;
/** How soon a lamp has caught, and how soon one has gone out, in seconds. */
const [CATCHES_S, GOES_S] = [4, 5];
/** The lamps that were there before don't all catch at once. */
const ONE_AFTER_ANOTHER_S = 0.7;
/** How soon the site is told again that somebody has risen, if it didn't hear it. */
const TELLS_AGAIN_S = 20;
const MINUTE_MS = 60_000;
/** In minutes. A stick that is this much shorter than it should be by now was broken. */
const BROKEN = 0.5;

/** A lamp over the altar, and how far it burns, 0 to 1. */
export interface LampAbove {
  id: string;
  lit: number;
}

/** A stick that burns: when it was lit, and how many minutes of it are left. */
interface Burns {
  at: number;
  left: number;
}

/** A lamp that is out here, and may still burn for others until then, because the site hasn't heard of it. */
interface Leaving {
  key: string;
  until: number;
}

interface Given {
  now(): number;
  recall<T>(key: string, otherwise: T): T;
  keep(key: string, value: unknown): void;
  /** Made of chance. Only who has it can put the lamp out. */
  newKey(): string;
  /** Says that somebody sits for so many minutes more, or no longer, and brings the lamps of the others. Nothing if nobody answers. */
  ask(key: string, minutes: number): Promise<string[] | undefined>;
}

/** Whoever lights the small lamp beside the incense sits together with everyone else who has. Nobody learns who or where the others are. */
export class Company {
  /** Whether the small lamp is lit. */
  isLit: boolean;
  private mine: { key: string; at: number } | undefined;
  private leaving: Leaving[];
  private tellIn = 0;
  private saidLeft = Infinity;
  private askIn = 0;
  private others: string[] = [];
  private readonly above = new Map<string, { lit: number; waits: number }>();

  constructor(private readonly given: Given) {
    this.isLit = given.recall("together", false);
    this.mine = given.recall<{ key: string; at: number } | null>("together-as", null) ?? undefined;
    this.leaving = given.recall<Leaving[]>("together-gone", []);
  }

  light(isLit: boolean): void {
    this.isLit = isLit;
    this.given.keep("together", isLit);
  }

  get lamps(): LampAbove[] {
    return [...this.above].filter(([, { waits }]) => waits <= 0).map(([id, { lit }]) => ({ id, lit }));
  }

  /** `stick` is the one that somebody sits by now. */
  step(stick: Burns | undefined, seconds: number): void {
    const sits = this.isLit ? stick : undefined;
    if (this.mine && this.mine.at !== sits?.at) this.rise();
    this.takeAlong(seconds);
    if (sits) this.sit(sits, seconds);
    this.burn(sits ? [...ALWAYS, ...this.others] : [], seconds);
  }

  private sit({ at, left }: Burns, seconds: number): void {
    if (!this.mine) {
      this.mine = { key: this.given.newKey(), at };
      this.given.keep("together-as", this.mine);
      this.askIn = 0;
    }
    this.askIn -= seconds;
    this.saidLeft -= seconds / 60;
    if (this.askIn > 0 && this.saidLeft - left < BROKEN) return;
    this.askIn = ASKS_EVERY_S;
    this.saidLeft = left;
    const { mine } = this;
    /* If nobody answers, the ones who were there are thought to be there still. */
    void this.given.ask(mine.key, left).then((others) => others && this.mine === mine && (this.others = others));
  }

  private rise(): void {
    this.remember([...this.leaving, { key: this.mine!.key, until: this.given.now() + Math.min(LONGEST, this.saidLeft) * MINUTE_MS }]);
    this.tellIn = 0;
    this.mine = undefined;
    this.given.keep("together-as", null);
    this.others = [];
  }

  private remember(leaving: Leaving[]): void {
    this.leaving = leaving;
    this.given.keep("together-gone", leaving);
  }

  /** Whoever rises takes their lamp along, even if there was no signal at first. */
  private takeAlong(seconds: number): void {
    if (!this.leaving.length || (this.tellIn -= seconds) > 0) return;
    this.tellIn = TELLS_AGAIN_S;
    for (const one of this.leaving) {
      if (one.until < this.given.now()) this.remember(this.leaving.filter((other) => other !== one));
      else void this.given.ask(one.key, 0).then((heard) => heard && this.remember(this.leaving.filter((other) => other !== one)));
    }
  }

  private burn(there: string[], seconds: number): void {
    let after = 0;
    for (const id of there) if (!this.above.has(id)) this.above.set(id, { lit: 0, waits: (after += ONE_AFTER_ANOTHER_S) });
    for (const [id, lamp] of this.above) {
      lamp.waits -= seconds;
      const isThere = there.includes(id);
      if (lamp.waits <= 0) lamp.lit = Math.min(1, Math.max(0, lamp.lit + (isThere ? seconds / CATCHES_S : -seconds / GOES_S)));
      if (!isThere && (lamp.lit === 0 || lamp.waits > 0)) this.above.delete(id);
    }
  }
}
