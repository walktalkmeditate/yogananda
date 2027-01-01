import type { SkyYear } from "@yogananda/core";
import { drawEye, drawGold, drawYear, SHEET } from "./drawn.ts";
import type { Drawing, Now } from "./heavens.ts";
import type { View } from "./view.ts";
import { LENS, RING } from "./worlds.ts";

/** The sky where there is no graphics card: the year in front as it would be on paper, seen from straight above. */
export class Plain implements Drawing {
  readonly isGone = false;
  private readonly pen: CanvasRenderingContext2D;
  private readonly sheet = document.createElement("canvas");
  private all: SkyYear[] = [];
  private on: SkyYear | undefined;
  private view: View | undefined;
  private ratio = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.pen = canvas.getContext("2d")!;
    /* A phone may have wiped the sheet while nobody looked. */
    document.addEventListener("visibilitychange", () => (this.on = undefined));
  }

  years(years: SkyYear[]): void {
    this.all = years;
    this.on = undefined;
  }

  fit(view: View, ratio: number): void {
    [this.view, this.ratio, this.on] = [view, ratio, undefined];
    this.canvas.width = Math.round(view.wide * ratio);
    this.canvas.height = Math.round(view.high * ratio);
  }

  /** How far the edge of a year is from the star, in pixels. */
  private get edge(): number {
    return (LENS / this.view!.home) * this.view!.half;
  }

  private paint(year: SkyYear): void {
    const { edge, ratio } = this;
    this.sheet.width = this.sheet.height = Math.ceil(2 * edge * SHEET * ratio);
    const pen = this.sheet.getContext("2d")!;
    pen.setTransform(ratio, 0, 0, ratio, this.sheet.width / 2, this.sheet.height / 2);
    drawYear(pen, year, edge);
    this.on = year;
  }

  draw({ front, chosen }: Now): void {
    const { pen, view, ratio, edge } = this;
    if (!view) return;
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.fillStyle = "#0b0a0a";
    pen.fillRect(0, 0, view.wide, view.high);
    pen.translate(view.x, view.y);
    const year = this.all[front];
    if (year) {
      if (this.on !== year) this.paint(year);
      pen.drawImage(this.sheet, -edge * SHEET, -edge * SHEET, 2 * edge * SHEET, 2 * edge * SHEET);
      if (chosen !== undefined) drawGold(pen, year, year.sats[chosen]!, edge, 1);
    }
    drawEye(pen, edge * RING);
  }
}
