export const KEPT_UNDER = "altar.";

/** What this device remembers. Private browsing can refuse storage, and then nothing is kept. */
export function recall<T>(key: string, otherwise: T): T {
  try {
    const kept = localStorage.getItem(KEPT_UNDER + key);
    return kept === null ? otherwise : (JSON.parse(kept) as T);
  } catch {
    return otherwise;
  }
}

export function keep(key: string, value: unknown): void {
  try {
    localStorage.setItem(KEPT_UNDER + key, JSON.stringify(value));
  } catch {
    return;
  }
}
