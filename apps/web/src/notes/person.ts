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
  private waiting: ((pass: string) => void)[] = [];

  constructor(
    private readonly where: HTMLElement,
    private readonly sitekey: string,
  ) {
    void this.begin();
  }

  private async begin(): Promise<void> {
    try {
      this.turnstile = await load();
    } catch {
      return this.settle("");
    }
    this.id = this.turnstile.render(this.where, {
      sitekey: this.sitekey,
      theme: document.documentElement.dataset["page"] === "light" ? "light" : "dark",
      size: this.where.clientWidth < WIDE_PX ? "compact" : "flexible",
      appearance: "interaction-only",
      callback: (pass: string) => this.settle(pass),
      "error-callback": () => {
        this.settle("");
        return true;
      },
      "expired-callback": () => (this.pass = ""),
    });
  }

  private settle(pass: string): void {
    this.pass = pass;
    for (const tell of this.waiting.splice(0)) tell(pass);
  }

  /** A pass, once there is one, or nothing if the check can't be made. Each can be used once. */
  async take(): Promise<string> {
    if (!this.turnstile && !loading) void this.begin();
    const pass = this.pass || (await new Promise<string>((tell) => this.waiting.push(tell)));
    this.pass = "";
    return pass;
  }

  again(): void {
    if (this.id) this.turnstile?.reset(this.id);
  }

  end(): void {
    this.settle("");
    if (this.id) this.turnstile?.remove(this.id);
    this.id = "";
  }
}
