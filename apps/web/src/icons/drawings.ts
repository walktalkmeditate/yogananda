/**
 * The site's icons, on a 24 by 24 square: one line, 1.6 wide, with round ends. A flame is the only thing ever filled,
 * and only where fire is what the button is about.
 */
const FLAME = "M.7 0C.9 2.5 3.5 3.7 3.5 6.6 3.5 8.6 2 10 0 10S-3.5 8.6-3.5 6.7C-3.5 5.2-2.7 4-1.8 3.1-1.7 4-1.3 4.6-.8 4.8-.9 3-.4 1.3.7 0Z";
const flame = (x: number, y: number, size = 1) => `<path class="fire" transform="translate(${x} ${y}) scale(${size})" d="${FLAME}"/>`;
const line = (d: string) => `<path d="${d}"/>`;

export const DRAWINGS = {
  hear: line("M4 9.7v4.6h3.3L12 18.3V5.7L7.3 9.7ZM15.2 9.2a4.2 4.2 0 0 1 0 5.6M17.8 6.7a7.8 7.8 0 0 1 0 10.6"),
  stop: line("M7.5 6h9A1.5 1.5 0 0 1 18 7.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 16.5v-9A1.5 1.5 0 0 1 7.5 6Z"),
  save: line("M6.5 20.5V9.2C6.5 6.2 9.2 5 12 2.8c2.8 2.2 5.5 3.4 5.5 6.4v11.3L12 16.2Z"),
  share: line("M12 14.5V3.5M8 7.2l4-3.9 4 3.9M7 11H5.5v9.5h13V11H17"),
  offer: flame(12, 6.9, 0.95) + line("M19.9 9.2A8.7 8.7 0 1 1 14.7 3.7M14.4 1.5l1 2.5-2.3 1.5"),
  lamp: flame(12, 2.2, 1.05) + line("M3.5 14.2h17c-.6 3.8-3.9 6.3-8.5 6.3s-7.9-2.5-8.5-6.3ZM8.5 20.2h7"),
  sit: line("M12 3a2.3 2.3 0 1 1 0 4.6A2.3 2.3 0 0 1 12 3ZM12 9.8c-2.3 0-3.5 1.2-3.9 3.2L7.2 16l-3.6 2.2c-1 .7-.6 2.3.8 2.3h15.2c1.4 0 1.8-1.6.8-2.3L16.8 16l-.9-3c-.4-2-1.6-3.2-3.9-3.2ZM8.5 18.1 12 16.6l3.5 1.5"),
  book: line("M12 6.2C10 4.6 7 4.2 3.5 4.5v13.6c3.5-.3 6.5.1 8.5 1.7 2-1.6 5-2 8.5-1.7V4.5C17 4.2 14 4.6 12 6.2ZM12 6.2v13.6"),
  year: line("M4 6.5h16v13.5H4ZM4 10.3h16M8.2 4v3.8M15.8 4v3.8") + flame(12, 11.6, 0.68),
  altar: line("M5 20.5V11C5 7 8.5 5.6 12 2.5c3.5 3.1 7 4.5 7 8.5v9.5ZM3 20.5h18") + flame(12, 9.2, 0.92),
  unsave: line("M6.5 20.5V9.2C6.5 6.2 9.2 5 12 2.8c2.8 2.2 5.5 3.4 5.5 6.4v11.3L12 16.2ZM10 8.5l4 4M14 8.5l-4 4"),
  leave: line("M5.5 5.5l13 13M18.5 5.5l-13 13"),
  fill: line("M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"),
  find: flame(12, 2, 0.98) + line("M12 13.5v7M8.5 17.3l3.5 3.5 3.5-3.5"),
  back: line("M14.5 5.5 8 12l6.5 6.5"),
  on: line("M9.5 5.5 16 12l-6.5 6.5"),
} as const;

export type IconName = keyof typeof DRAWINGS;
