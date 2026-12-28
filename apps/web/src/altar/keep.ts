/** What this device remembers. Private browsing can refuse storage, and then nothing is kept. */
export function recall<T>(key: string, otherwise: T): T {
  try {
    const kept = localStorage.getItem(`altar.${key}`);
    return kept === null ? otherwise : (JSON.parse(kept) as T);
  } catch {
    return otherwise;
  }
}

export function keep(key: string, value: unknown): void {
  try {
    localStorage.setItem(`altar.${key}`, JSON.stringify(value));
  } catch {
    return;
  }
}
