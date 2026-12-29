import { FLAME } from "../icons/drawings.ts";
import type { Signed } from "./signed.ts";

/** For anyone who would rather not choose: the guru bead's plain flame. */
export const PLAIN: Signed = {
  id: "",
  name: "A plain flame",
  story: "The guru bead of the mala, for anyone who would rather not choose.",
  drawing: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path fill="currentColor" transform="translate(32 7) scale(5)" d="${FLAME}"/></svg>`,
};

let asked: Promise<Signed[]> | undefined;

/** Every sign, the plain flame first. If they can't be fetched, there is only the flame, and they are asked for again next time. */
export function signs(): Promise<Signed[]> {
  asked ??= fetch("/signs.json")
    .then((answer) => (answer.ok ? (answer.json() as Promise<Signed[]>) : Promise.reject(new Error(String(answer.status)))))
    .then((all) => [PLAIN, ...all])
    .catch(() => {
      asked = undefined;
      return [PLAIN];
    });
  return asked;
}

/** The drawing of a sign, or nothing while it can't be fetched. */
export const drawingOf = async (id: string | undefined): Promise<string | undefined> => (await signs()).find((one) => one.id === (id ?? ""))?.drawing;
