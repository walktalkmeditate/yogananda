import type { Phone } from "../phone/phone.ts";
import { bellAt, hangBell, planAhead } from "../phone/plan-ahead.ts";
import type { BellHere } from "../world/telling.ts";
import type { Altar } from "./altar.ts";

const NOT_ALLOWED = "Your phone doesn’t let the altar tell you anything. Allow it in the phone’s settings, and hang the bell again.";
const FAILED = "The lines couldn’t be made ready. Hang the bell again.";

const onTheClock = (minute: number): string => new Date(2000, 0, 1, 0, minute).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

interface Given {
  /** Lets it be heard. */
  ring(): void;
  refresh(): void;
}

/** The bell that brings a line each day. It hangs at one altar at most, and that altar's lines come. Only an app has it: a browser tells nothing once it is closed. */
export class DailyBell {
  private at = bellAt();
  private readonly touchedAt = new Map<string, number>();
  private readonly buttons = new Map<string, HTMLElement>();

  constructor(altars: Iterable<Altar>, private readonly phone: Phone, private readonly given: Given) {
    for (const altar of altars) {
      const button = altar.section.querySelector<HTMLElement>("[data-thing=bell]");
      if (!button) continue;
      button.hidden = false;
      this.buttons.set(altar.id, button);
      button.addEventListener("click", () => void this.touched(altar));
    }
    this.describe();
  }

  here(id: string): BellHere {
    const since = this.touchedAt.get(id);
    return { hangs: this.at === id, rung: since === undefined ? -1 : (performance.now() - since) / 1000 };
  }

  private hang(at: string | undefined): void {
    this.at = at;
    hangBell(at);
    this.describe();
    this.given.refresh();
  }

  private describe(): void {
    this.buttons.forEach((button, id) => button.setAttribute("aria-pressed", String(this.at === id)));
  }

  private async touched(altar: Altar): Promise<void> {
    this.touchedAt.set(altar.id, performance.now());
    navigator.vibrate?.(8);
    if (this.at === altar.id) {
      this.hang(undefined);
      altar.say("No lines will come.");
      await planAhead().catch(() => undefined);
      return;
    }
    this.given.ring();
    this.hang(altar.id);
    altar.say(await this.linesFor(altar));
  }

  /** Makes them ready, and says when the next one comes. */
  private async linesFor({ id, holdsAll }: Altar): Promise<string> {
    const takeDown = (why: string): string => {
      if (this.at === id) this.hang(undefined);
      return why;
    };
    try {
      if (!(await this.phone.mayTell())) return takeDown(NOT_ALLOWED);
      const [next] = await planAhead();
      if (!next) return "";
      return `${holdsAll ? "A line will come each day" : "His lines will come, one each day"}. The next comes at ${onTheClock(next.minute)}.`;
    } catch (error) {
      console.error(error);
      return takeDown(FAILED);
    }
  }
}
