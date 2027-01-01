import type sheets from "./sheets.json";

/** The photographs that stand behind each altar, so that a page can ask for them before its scripts do. */
export const SHEETS_OF: Record<string, (keyof typeof sheets)[]> = {
  altar: ["valley-snows", "valley-trees"],
  jesus: ["galilee-hills", "galilee-stones", "galilee-boat"],
  babaji: ["snows", "snows-hill"],
  "lahiri-mahasaya": ["benares-city", "benares-boat"],
  "sri-yukteswar": ["hooghly-bank", "hooghly-shore", "hooghly-red", "hooghly-wood", "hooghly-right", "hooghly-ferry"],
  yogananda: ["surf"],
  within: [],
};

/** Which land is behind each altar, by the name of its file in src/world/land. */
export const LAND_OF: Record<string, string> = {
  altar: "country",
  jesus: "galilee",
  babaji: "himalaya",
  "lahiri-mahasaya": "benares",
  "sri-yukteswar": "hooghly",
  yogananda: "encinitas",
  within: "within",
};
