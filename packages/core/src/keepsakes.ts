/** What lies on each master's altar out of his own story: its name, what is said when it is touched, where that is told, and whether something else comes after. */
export const KEEPSAKES: Record<string, { name: string; says: string; hasAfter?: boolean }> = {
  jesus: { name: "Five loaves and two fishes", says: "“And they did all eat, and were filled.” Matthew 14:20" },
  babaji: { name: "An empty bowl", says: "“It became heaped with hot butter-fried luchis, curry, and rare sweetmeats.” Chapter 34", hasAfter: true },
  "lahiri-mahasaya": { name: "The Gita he taught from", says: "“Solve all your problems through meditation.” Chapter 35" },
  "sri-yukteswar": { name: "Mangoes, and a bangle", says: "“I wear even now the heavy silver and lead bangle, a memento of that day.” Chapter 16" },
  yogananda: { name: "A silver amulet", says: "“When it has served its purpose, it shall vanish.” Chapter 2" },
};
