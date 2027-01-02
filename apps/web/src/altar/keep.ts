export const KEPT_UNDER = "altar.";
/** The altars as they last looked, in src/place/last-look.ts: a list of them, and each picture under its own name. */
export const [LOOKS, LOOK] = ["looks", "look "];

/** What this device remembers. Private browsing can refuse storage, and then nothing is kept. */
export function recall<T>(key: string, otherwise: T): T {
  try {
    const kept = localStorage.getItem(KEPT_UNDER + key);
    return kept === null ? otherwise : (JSON.parse(kept) as T);
  } catch {
    return otherwise;
  }
}

/** Whoever wants to know that something was kept, and under which name. */
const hearing = new Set<(key: string) => void>();
export const onKeep = (hear: (key: string) => void): void => void hearing.add(hear);

export const dropLook = (key: string): void => localStorage.removeItem(LOOK + key);

function dropAllLooks(): void {
  const looks = JSON.parse(localStorage.getItem(LOOKS) ?? "[]") as { key: string }[];
  for (const { key } of looks) dropLook(key);
  localStorage.removeItem(LOOKS);
}

export function keep(key: string, value: unknown): void {
  const write = (): void => localStorage.setItem(KEPT_UNDER + key, JSON.stringify(value));
  try {
    write();
  } catch {
    try {
      /* There may be no room left. What someone did here comes before how it looked. */
      dropAllLooks();
      write();
    } catch {
      return;
    }
  }
  for (const hear of hearing) hear(key);
}
