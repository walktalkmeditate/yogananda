import { signs } from "../notes/signs.ts";
import type { Signed } from "../notes/signed.ts";
import { Held } from "../pillar/held.ts";

/** How long the light has to rest at a chapter before its thing gathers, and how long one stays when there is another. */
const [GATHERS_AFTER_MS, STAYS_MS] = [240, 7000];

interface Given {
  still(): boolean;
  light(): { x: number; y: number };
}

/** The things out of a chapter, which its lamp holds out one after the other. Each leads to where its story is told. */
export class Things {
  private readonly held: Held;
  private readonly name: HTMLElement;
  private readonly story: HTMLElement;
  private chapter = 0;
  private next: ReturnType<typeof setTimeout> | undefined;
  private readonly all = signs();

  constructor(
    private readonly link: HTMLAnchorElement,
    /** The signs of each chapter's things. */
    private readonly holds: string[][],
    private readonly given: Given,
  ) {
    [this.name, this.story] = ["name", "story"].map((one) => link.querySelector<HTMLElement>(`[data-${one}]`)!) as [HTMLElement, HTMLElement];
    this.held = new Held(link.querySelector("canvas")!, { ...given, follow: (y) => link.style.setProperty("--climbs", `${y.toFixed(1)}px`) });
    this.held.open();
  }

  /** The light is at this chapter now, or on its way to it. */
  call(chapter: number): void {
    if (chapter === this.chapter) return;
    this.chapter = chapter;
    this.change(0);
  }

  private change(which: number): void {
    clearTimeout(this.next);
    this.held.loosen();
    delete this.link.dataset["shown"];
    this.next = setTimeout(() => void this.show(which), this.given.still() ? 0 : GATHERS_AFTER_MS);
  }

  private async show(which: number): Promise<void> {
    const { chapter } = this;
    const ids = this.holds[chapter - 1]!;
    const sign = (await this.all).find(({ id }) => id === ids[which]);
    if (!sign || chapter !== this.chapter) return;
    await this.held.gather(sign.drawing);
    this.tell(sign);
    if (ids.length > 1 && !this.given.still()) this.next = setTimeout(() => this.goOn((which + 1) % ids.length), STAYS_MS);
  }

  private tell({ name, story, page }: Signed): void {
    this.name.textContent = name;
    this.story.textContent = story;
    this.link.href = page!;
    this.link.dataset["shown"] = "";
  }

  /** While someone looks at a thing, it stays. */
  private goOn(which: number): void {
    if (this.link.matches(":hover, :focus-visible")) this.next = setTimeout(() => this.goOn(which), STAYS_MS);
    else this.change(which);
  }
}
