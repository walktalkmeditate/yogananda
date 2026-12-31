/** Whose altar stands on a chapter's card. All others are Yogananda's own story. */
const ABOUT: Record<string, number[]> = {
  "sri-yukteswar": [10, 12, 14, 15, 16, 17, 18, 19, 20, 21, 23, 42, 43],
  "lahiri-mahasaya": [3, 26, 31, 32, 35],
  babaji: [33, 34, 36, 37],
};

export const sceneOfChapter = (number: number): string => Object.entries(ABOUT).find(([, chapters]) => chapters.includes(number))?.[0] ?? "yogananda";
