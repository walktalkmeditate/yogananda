import type { Signed } from "../notes/signed.ts";
import { signs } from "../notes/signs.ts";
import { Held } from "../pillar/held.ts";
import type { Inked } from "../pillar/swarm.ts";
import { InTurn } from "./in-turn.ts";

interface Given {
  still(): boolean;
  light(): { x: number; y: number };
}
interface Ready {
  sign: Signed;
  points: Inked;
}

/** The things out of a chapter, which its lamp holds out one after the other. Each leads to where its story is told. */
export class Things {
  private readonly held: Held;
  private readonly inTurn: InTurn<Ready>;
  private chapter = 0;

  constructor(private readonly link: HTMLAnchorElement, private readonly rows: HTMLElement[], given: Given) {
    this.held = new Held(link.querySelector("canvas")!, { ...given, follow: (y) => link.style.setProperty("--climbs", `${y.toFixed(1)}px`) });
    this.inTurn = new InTurn({
      ready: (id) => this.ready(id),
      show: (thing) => this.show(thing),
      letGo: () => this.letGo(),
      isLookedAt: () => link.matches(":hover, :focus-visible"),
      still: given.still,
    });
    this.held.open();
  }

  /** The light is at this chapter now, or on its way to it. */
  call(chapter: number): void {
    if (chapter === this.chapter) return;
    this.chapter = chapter;
    const row = this.rows[chapter - 1]!;
    this.inTurn.call(row.dataset["holds"]!.split(" "));
    /* In its own chapter's row it is where the keyboard and a screen reader look for it. */
    row.append(this.link);
  }

  private async ready(id: string): Promise<Ready | undefined> {
    const sign = (await signs()).find((one) => one.id === id);
    return sign && { sign, points: await this.held.read(sign.drawing) };
  }

  private letGo(): void {
    this.held.loosen();
    delete this.link.dataset["shown"];
  }

  private show({ sign: { name, story, page }, points }: Ready): void {
    this.held.gather(points);
    this.link.querySelector("[data-name]")!.textContent = name;
    this.link.querySelector("[data-story]")!.textContent = story;
    this.link.href = page!;
    this.link.dataset["shown"] = "";
  }
}
