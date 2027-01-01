/** The part of Cloudflare's Turnstile that is used here. */
interface Turnstile {
  render(where: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
/** Its wide shape is never narrower than this. */
const WIDE_PX = 300;
/** How long the check may take while it asks nothing of the person. */
const PATIENCE_MS = 25_000;

let loading: Promise<Turnstile> | undefined;
/** Nothing is asked of Cloudflare until someone offers a note. */
function load(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((ready, failed) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => (window.turnstile ? ready(window.turnstile) : failed(new Error("no check")));
    script.onerror = () => failed(new Error("no signal"));
    document.head.append(script);
  }).catch((why: unknown) => {
    loading = undefined;
    throw why;
  });
  return loading;
}

/** Checks that whoever is offering is a person. It shows something only if it isn't sure. */
export class PersonCheck {
  private turnstile: Turnstile | undefined;
  private id = "";
  private pass = "";
  /** It couldn't be made, and nothing more will come of it until it is begun again. */
  private hasFailed = false;
  private isAsking = false;
  private isOver = false;
  private waiting: ((pass: string) => void)[] = [];

  constructor(
    private readonly where: HTMLElement,
    private readonly sitekey: string,
  ) {
    void this.begin();
  }

  private async begin(): Promise<void> {
    this.hasFailed = false;
    try {
      this.turnstile = await load();
      if (this.isOver) return;
      this.id = this.turnstile.render(this.where, {
        sitekey: this.sitekey,
        theme: document.documentElement.dataset["page"] === "light" ? "light" : "dark",
        size: this.where.clientWidth < WIDE_PX ? "compact" : "flexible",
        appearance: "interaction-only",
        callback: (pass: string) => this.settle(pass),
        "error-callback": () => {
          this.fail();
          return true;
        },
        "unsupported-callback": () => this.fail(),
        "expired-callback": () => (this.pass = ""),
        "before-interactive-callback": () => (this.isAsking = true),
        "after-interactive-callback": () => (this.isAsking = false),
      });
    } catch {
      this.fail();
    }
  }

  private fail(): void {
    this.hasFailed = true;
    this.settle("");
  }

  private settle(pass: string): void {
    this.pass = pass;
    for (const tell of this.waiting.splice(0)) tell(pass);
  }

  /** A pass, once there is one, or nothing if the check can't be made. Each can be used once. */
  async take(): Promise<string> {
    if (!this.pass && this.hasFailed) this.again();
    if (!this.pass) {
      const given = new Promise<string>((tell) => this.waiting.push(tell));
      const patience = setTimeout(() => !this.isAsking && this.fail(), PATIENCE_MS);
      await given;
      clearTimeout(patience);
    }
    const { pass } = this;
    this.pass = "";
    return pass;
  }

  again(): void {
    this.hasFailed = false;
    if (this.id) this.turnstile!.reset(this.id);
    else void this.begin();
  }

  end(): void {
    this.isOver = true;
    this.settle("");
    if (this.id) this.turnstile!.remove(this.id);
  }
}
