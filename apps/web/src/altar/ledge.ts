/** Where things stand on the altar of five just now, in the window's own pixels. */
export interface Ledge {
  box: DOMRect;
  icons: HTMLElement[];
  pictures: DOMRect[];
  lamps: DOMRect[];
  /** The width of the smallest picture. Everything on the ledge is sized by it. */
  size: number;
  /** Where the lowest lamps stand. */
  foot: number;
  /** The lower two pictures, left and right, when the altar has two rows. In one row there is no room between them. */
  between: [DOMRect, DOMRect] | undefined;
}

export function measureLedge(section: HTMLElement): Ledge | undefined {
  const box = section.getBoundingClientRect();
  const icons = [...section.querySelectorAll<HTMLElement>("[data-icon]")];
  const boxesOf = (part: string) => icons.map((icon) => icon.querySelector(part)!.getBoundingClientRect());
  const [pictures, lamps] = [boxesOf(".picture"), boxesOf(".lamp")];
  if (!box.width || !pictures[0]?.width) return undefined;
  const foot = Math.max(...lamps.map(({ bottom }) => bottom));
  const row = pictures.filter((_, i) => foot - lamps[i]!.bottom < 2).sort((a, b) => a.left - b.left);
  return { box, icons, pictures, lamps, size: Math.min(...pictures.map(({ width }) => width)), foot, between: row.length === 2 ? [row[0]!, row[1]!] : undefined };
}

/** Calls this now and whenever anything that could move the ledge has changed size. */
export function whenLedgeMoves(section: HTMLElement, moved: () => void): void {
  const sizes = new ResizeObserver(moved);
  for (const part of [section, section.querySelector(".words")!]) sizes.observe(part);
}
