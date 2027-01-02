import { backup, type Kept, merged, readBackup } from "@yogananda/core";

/** What goes along with the phone's own backup: a copy, and which installation of the app wrote it. */
interface Spare {
  by: string;
  copy: string;
}

const isEmpty = ({ saves, saints, finished, place, sats, settings }: Kept): boolean => ![saves, saints, finished, sats, Object.keys(settings)].some((all) => all.length) && !place;

/** Undefined when there is nothing yet. A spare of the same things is always the same, whenever it is made. */
export const spareOf = (kept: Kept, me: string): string | undefined => (isEmpty(kept) ? undefined : JSON.stringify({ by: me, copy: backup(kept, 0) } satisfies Spare));

function read(spare: string): Spare | undefined {
  try {
    const { by, copy } = JSON.parse(spare) as Partial<Spare>;
    return typeof by === "string" && typeof copy === "string" ? { by, copy } : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Adds what the spares hold that this app didn't write itself, because it was deleted and put back, or because another phone of
 * theirs did. `me` is undefined when it has never written one. Only then are things set as they were in the spare.
 */
export function takenIn(here: Kept, spares: string[], me: string | undefined): Kept {
  return spares.reduce((all, spare) => {
    const found = read(spare);
    const theirs = found && found.by !== me ? readBackup(found.copy) : undefined;
    if (!theirs) return all;
    return merged(all, me === undefined ? theirs : { ...theirs, settings: { ...theirs.settings, ...all.settings } });
  }, here);
}
