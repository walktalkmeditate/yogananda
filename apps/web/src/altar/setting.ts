export type Size = "large" | "medium" | "small";

/** Roughly how many letters fit across the words under an altar. */
const ACROSS = 52;

/** How large to set a line. The altar has room for about two rows at full size. */
export function sizeOf(text: string): Size {
  const rows = text.split("\n").reduce((sum, verse) => sum + Math.ceil(verse.length / ACROSS), 0);
  return rows <= 2 ? "large" : rows <= 4 ? "medium" : "small";
}
