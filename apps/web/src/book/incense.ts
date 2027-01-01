/** In pixels: the ember's grip, the bamboo past the end, the row, how far above it the smoke is seen, and how far below it the glow. */
const [GRIP, BAMBOO, ROW, SMOKE, GLOW] = [24, 15, 36, 104, 8];
/** How far below the row's middle the stick lies. */
const LOW = 5;
/** Puffs a second, how fast they rise, and how far they stray by the time they are gone. */
const [PUFFS, RISES, STRAYS] = [30, 24, 15];
/** Smoke that is pulled longer than this between two puffs gets thinner, and past the second it breaks. */
const [THINS_PX, BREAKS_PX] = [2.5, 70];
/** Over how many puffs a thread runs out at its ends. */
const TAPERS = 7;
/** How quickly the smoke answers the voice. */
const ANSWERS = 9;
/** How quickly an ember takes or dies. */
const TAKES = 1.6;
const still = matchMedia("(prefers-reduced-motion: reduce)");

type Point = readonly [x: number, y: number];
interface Edge {
  x: number;
  y: number;
  wide: number;
}
interface Puff {
  born: number;
  x: number;
  /** How loud the voice was, so that the smoke carries what was said. */
  thick: number;
}
export interface Burning {
  /** How much of it has burned, from 0 to 1. */
  at: number;
  /** How loud the voice is. */
  level: number;
  isLit: boolean;
  /** How far the lamp is down for the night. */
  lowered: number;
}

/** Always the same number for the same place, so that a stick keeps its grain. */
const grain = (place: number): number => Math.abs((Math.sin(place * 127.1) * 43758.5453) % 1);

/** A chapter is a stick of incense. What was heard is ash, an ember is where the voice is, and its smoke rises from there. */
export class Incense {
  private readonly canvas = document.createElement("canvas");
  private readonly pen = this.canvas.getContext("2d")!;
  private readonly stick = document.createElement("canvas");
  private readonly ash = document.createElement("canvas");
  private readonly sharp = Math.min(2, devicePixelRatio);
  private long = 0;
  private puffs: Puff[] = [];
  private now = 0;
  private due = 0;
  private lit = 0;
  private loud = 0;
  private smoke = "";
  private drawnAt = NaN;

  constructor(
    private readonly row: HTMLElement,
    line: HTMLElement,
  ) {
    this.canvas.setAttribute("aria-hidden", "true");
    row.append(this.canvas);
    new ResizeObserver(() => this.lay(line.offsetWidth - GRIP)).observe(line);
    /* The page can be light or dark, and the listening room is always dark. */
    new MutationObserver(() => this.smoke !== this.smokeNow() && this.lay(this.long)).observe(document.documentElement, { attributeFilter: ["data-page", "data-listening"] });
  }

  private smokeNow(): string {
    return getComputedStyle(this.row).getPropertyValue("--smoke");
  }

  /** Cuts a stick of this length, and the ash that it will leave. */
  private lay(long: number): void {
    if (long <= 0) return;
    this.long = long;
    this.drawnAt = NaN;
    this.smoke = this.smokeNow();
    const wide = long + BAMBOO + GRIP;
    for (const [canvas, high] of [[this.canvas, ROW + SMOKE + GLOW], [this.stick, 8], [this.ash, 8]] as const) {
      canvas.width = Math.round(wide * this.sharp);
      canvas.height = Math.round(high * this.sharp);
    }
    this.canvas.style.width = `${wide}px`;
    this.canvas.style.height = `${ROW + SMOKE + GLOW}px`;
    this.pen.setTransform(this.sharp, 0, 0, this.sharp, (GRIP / 2) * this.sharp, 0);

    const stick = this.stick.getContext("2d")!;
    stick.scale(this.sharp, this.sharp);
    const bamboo = stick.createLinearGradient(0, 3, 0, 5.2);
    bamboo.addColorStop(0, "#d9b983");
    bamboo.addColorStop(1, "#8f6d3f");
    stick.fillStyle = bamboo;
    stick.beginPath();
    stick.roundRect(long - 6, 3.2, BAMBOO + 6, 1.7, 0.85);
    stick.fill();
    const paste = stick.createLinearGradient(0, 2, 0, 6);
    paste.addColorStop(0, "#a87d56");
    paste.addColorStop(0.45, "#7d583a");
    paste.addColorStop(1, "#4b3220");
    stick.fillStyle = paste;
    stick.beginPath();
    stick.roundRect(0, 2.1, long, 3.8, [0, 1.6, 1.6, 0]);
    stick.fill();
    for (let x = 0; x < long; x += 1.3) {
      stick.fillStyle = grain(x) > 0.5 ? `rgb(230 190 140 / ${0.3 * grain(x + 7)})` : `rgb(30 16 8 / ${0.45 * grain(x + 7)})`;
      stick.fillRect(x, 2.3 + 2.6 * grain(x + 3), 1 + grain(x + 5), 0.8);
    }

    /* It has crumbled, and lies a little lower than the stick did. */
    const ash = this.ash.getContext("2d")!;
    ash.scale(this.sharp, this.sharp);
    ash.fillStyle = `rgb(${this.smoke})`;
    for (let x = 0; x < long; x += 1.15) {
      const [big, there] = [0.5 + 1.1 * grain(x + 11), grain(x + 13)];
      ash.globalAlpha = 0.24 + 0.4 * there;
      ash.beginPath();
      ash.ellipse(x, 5.6 - big * 0.5 - 0.9 * there * there, big * 1.15, big * 0.7, 0, 0, 7);
      ash.fill();
    }
  }

  /** Lets it burn on for so many seconds. */
  burn(seconds: number, { at, level, isLit, lowered }: Burning): void {
    if (this.row.hidden || document.documentElement.dataset.listening === "alone") {
      this.puffs = [];
      return;
    }
    if (!this.long) return;
    const x = at * this.long;
    if (still.matches) {
      if (this.drawnAt === x) return;
      this.drawnAt = x;
      this.lit = 1;
      this.puffs = Array.from({ length: PUFFS * 5 }, (_, n) => ({ born: n / PUFFS - 5, x, thick: 0.7 }));
      return this.draw(x, 0.5);
    }
    this.now += seconds;
    this.loud += (level - this.loud) * Math.min(1, seconds * ANSWERS);
    this.lit += ((isLit ? 1 - 0.55 * lowered : 0) - this.lit) * Math.min(1, seconds * TAKES);
    for (this.due += seconds * PUFFS; this.due >= 1; this.due--) this.puffs.push({ born: this.now, x, thick: this.lit * (0.35 + 0.9 * this.loud) });
    const gone = this.puffs.findIndex(({ born }) => (this.now - born) * RISES < SMOKE);
    if (gone > 0) this.puffs.splice(0, gone);
    this.draw(x, level);
  }

  private draw(x: number, level: number): void {
    const { pen, sharp } = this;
    pen.clearRect(-GRIP, 0, this.long + BAMBOO + GRIP * 2, ROW + SMOKE + GLOW);
    const lies = SMOKE + ROW / 2 + LOW;
    const slice = (from: HTMLCanvasElement, start: number, end: number): void => {
      if (end - start < 0.5) return;
      pen.drawImage(from, start * sharp, 0, (end - start) * sharp, 8 * sharp, start, lies - 4, end - start, 8);
    };
    slice(this.ash, 0, x - 5);
    slice(this.stick, x, this.long + BAMBOO);
    this.drawSmoke(lies);

    /* Behind the ember a little ash still holds its shape. Before it, the stick is charred. */
    const held = pen.createLinearGradient(x - 9, 0, x, 0);
    held.addColorStop(0, "rgb(170 162 152 / 0)");
    held.addColorStop(0.35, "rgb(182 174 164 / 0.9)");
    held.addColorStop(1, "rgb(120 92 76)");
    pen.fillStyle = held;
    pen.fillRect(x - 9, lies - 1.6, 9, 3.2);
    const charred = pen.createLinearGradient(x, 0, x + 8, 0);
    charred.addColorStop(0, "rgb(20 10 6 / 0.95)");
    charred.addColorStop(1, "rgb(20 10 6 / 0)");
    pen.fillStyle = charred;
    pen.fillRect(x, lies - 2, Math.min(8, this.long - x), 4);

    const breath = this.lit * (0.74 + 0.26 * level + 0.06 * Math.sin(this.now * 2.3));
    const [glow, core] = [pen.createRadialGradient(x, lies, 0, x, lies, 17), pen.createRadialGradient(x, lies, 0, x, lies, 3.6)];
    glow.addColorStop(0, `rgb(255 140 50 / ${0.62 * breath})`);
    glow.addColorStop(0.35, `rgb(242 120 40 / ${0.24 * breath})`);
    glow.addColorStop(1, "rgb(242 120 40 / 0)");
    pen.fillStyle = glow;
    pen.fillRect(x - 17, lies - 17, 34, 34);
    core.addColorStop(0, `rgb(255 232 178 / ${breath})`);
    core.addColorStop(0.45, `rgb(255 150 58 / ${breath})`);
    core.addColorStop(1, `rgb(214 62 14 / ${0.75 * breath})`);
    pen.fillStyle = core;
    pen.beginPath();
    pen.ellipse(x, lies, 3.4, 2.5, 0, 0, 7);
    pen.fill();
  }

  /** Two threads that part as they rise, with a thin veil between them. */
  private drawSmoke(lies: number): void {
    const { pen } = this;
    const fades = (strong: number): CanvasGradient => {
      const up = pen.createLinearGradient(0, lies, 0, lies - SMOKE);
      for (const [far, seen] of [[0, 0], [0.05, 1], [0.32, 0.5], [0.65, 0.17], [1, 0]] as const) up.addColorStop(far, `rgb(${this.smoke} / ${strong * seen})`);
      return up;
    };
    const [thread, haze, veil] = [fades(0.6), fades(0.13), fades(0.15)];

    let run: { left: Edge; right: Edge }[] = [];
    const end = (): void => {
      if (run.length > 2) {
        this.fill(veil, run.map(({ left }) => [left.x, left.y]), run.map(({ right }) => [right.x, right.y]));
        for (const side of ["left", "right"] as const) {
          for (const [look, wider, more] of [[haze, 2.4, 2.5], [thread, 1, 0]] as const) {
            const edge = (way: number) =>
              run.map((one, n): Point => {
                const { x, y, wide } = one[side];
                const [from, to] = [run[Math.max(0, n - 1)]![side], run[Math.min(run.length - 1, n + 1)]![side]];
                const ends = Math.min(1, (n + 1) / TAPERS, (run.length - n) / TAPERS);
                const out = (way * ends * (wide * wider + (wide && more))) / (Math.hypot(to.x - from.x, to.y - from.y) || 1);
                return [x + (from.y - to.y) * out, y + (to.x - from.x) * out];
              });
            this.fill(look, edge(-1), edge(1));
          }
        }
      }
      run = [];
    };
    let before: { x: number; y: number } | undefined;
    for (const { born, x, thick } of this.puffs) {
      const high = (this.now - born) * RISES;
      const far = high / SMOKE;
      const strays = x + STRAYS * far ** 1.5 * (Math.sin(born * 1.5 + far) + 0.45 * Math.sin(born * 3.3 + 1.3 + far * 2));
      const parts = 9 * far ** 1.2 * Math.sin(born * 1.1 + 0.6 + far * 2.4);
      const y = lies - 2 - high;
      const pulled = before ? Math.hypot(strays - before.x, y - before.y) : 0;
      if (pulled > BREAKS_PX) end();
      before = { x: strays, y };
      const wide = thick * (0.45 + 1.5 * far) * Math.min(1, THINS_PX / Math.max(pulled, 0.1)) ** 0.5;
      run.push({ left: { x: strays - parts, y, wide }, right: { x: strays + parts, y, wide: wide * 0.7 } });
    }
    end();
  }

  private fill(look: CanvasGradient, there: Point[], back: Point[]): void {
    const { pen } = this;
    pen.fillStyle = look;
    pen.beginPath();
    for (const [x, y] of [...there, ...back.reverse()]) pen.lineTo(x, y);
    pen.fill();
  }
}
